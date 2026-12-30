import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { clearApiCache } from '../utils/api';
import { clearSavedToday } from '../utils/savedToday';
import { fetchFastingData } from '../utils/fastingService';
import tokenStore from '../utils/authToken';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  // Initialize user immediately from localStorage only if BOTH token and user profile exist
  const [user, setUser] = useState(() => {
    try {
      const token = tokenStore.getToken();
      const savedUser = localStorage.getItem('lifeos_user');
      if (!token || !savedUser) {
        return null;
      }
      return JSON.parse(savedUser);
    } catch (e) {
      return null;
    }
  });

  // Only show full loading spinner if token exists but cached user object has not been loaded yet
  const [loading, setLoading] = useState(() => {
    const token = tokenStore.getToken();
    const cachedUser = localStorage.getItem('lifeos_user');
    return Boolean(token && !cachedUser);
  });

  useEffect(() => {
    const handleSessionExpired = () => {
      tokenStore.clearToken();
      localStorage.removeItem('lifeos_user');
      clearSavedToday(localStorage);
      setUser(null);
    };

    window.addEventListener('lifeos-session-expired', handleSessionExpired);
    return () => window.removeEventListener('lifeos-session-expired', handleSessionExpired);
  }, []);

  // Loads the profile and resolves to the new token that comes with it. A profile
  // that is the same stays the same object, so nothing depending on it starts over.
  const loadProfile = useCallback(async () => {
    const asked = tokenStore.getToken();
    const res = await api.get('/auth/profile');
    // Signed out, or in as someone else, while it was loading.
    if (tokenStore.getToken() !== asked) return null;
    const { token, ...profile } = res.data;
    const userData = {
      ...profile,
      currency: profile.currency || localStorage.getItem('lifeos_currency') || 'USD',
    };
    setUser((prev) => (JSON.stringify(prev) === JSON.stringify(userData) ? prev : userData));
    localStorage.setItem('lifeos_user', JSON.stringify(userData));
    localStorage.setItem('lifeos_currency', userData.currency);
    return token;
  }, []);

  // The profile was changed on another device.
  const refreshUser = useCallback(
    () => loadProfile().catch((err) => console.warn('Profile refresh notice:', err.message)),
    [loadProfile]
  );

  useEffect(() => {
    const fetchUser = async () => {
      const token = tokenStore.getToken();
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        const newToken = await loadProfile();
        if (newToken) {
          tokenStore.setToken(newToken);
        }
        fetchFastingData();
      } catch (err) {
        // If the backend returns 401 or 403, the session/token is invalid or expired
        if (err.response && (err.response.status === 401 || err.response.status === 403)) {
          console.warn('Session expired or unauthorized, clearing local auth credentials');
          tokenStore.clearToken();
          localStorage.removeItem('lifeos_user');
          clearSavedToday(localStorage);
          setUser(null);
        } else {
          console.warn('Profile fetch validation notice:', err.message);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [loadProfile]);

  // Every way of signing in ends with this answer.
  const signedIn = async ({ token, ...userData }) => {
    const savedCurrency = localStorage.getItem('lifeos_currency');
    if (!userData.currency && savedCurrency) {
      userData.currency = savedCurrency;
    } else if (userData.currency) {
      localStorage.setItem('lifeos_currency', userData.currency);
    }
    await tokenStore.setToken(token);
    localStorage.setItem('lifeos_user', JSON.stringify(userData));
    setUser(userData);
  };

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    await signedIn(res.data);
    fetchFastingData();
    return res.data;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    await signedIn(res.data);
    fetchFastingData();
    return res.data;
  };

  const loginWithGoogle = async (credentialOrParams) => {
    const payload =
      typeof credentialOrParams === 'object' && credentialOrParams !== null ? credentialOrParams : { credential: credentialOrParams };
    const res = await api.post('/auth/google', payload);
    await signedIn(res.data);
    fetchFastingData();
    return res.data;
  };

  // Signs out the other devices; this one goes on with the token in the answer.
  const changePassword = async (currentPassword, newPassword) => {
    const res = await api.put('/auth/password', { currentPassword, newPassword });
    await signedIn(res.data);
  };

  // `proof` is { password }, or { email } for an account without a password.
  const deleteAccount = async (proof) => {
    await api.delete('/auth/account', { data: proof });
    logout();
    // Nothing of the account stays on this device; the look and language do.
    Object.keys(localStorage)
      .filter((key) => key.startsWith('lifeos_') && !['lifeos_theme', 'lifeos_language'].includes(key))
      .forEach((key) => localStorage.removeItem(key));
  };

  const logout = () => {
    clearApiCache();
    tokenStore.clearToken();
    localStorage.removeItem('lifeos_user');
    clearSavedToday(localStorage);
    setUser(null);
  };

  // Fails when it couldn't be saved, so that the page can say so.
  const updateUser = async (updatedData) => {
    const asked = tokenStore.getToken();
    const { data } = await api.put('/auth/profile', updatedData);
    // Signed out, or in as someone else, while it was saving.
    if (tokenStore.getToken() !== asked) return null;
    const { token: _token, ...profile } = data;
    if (profile.currency) localStorage.setItem('lifeos_currency', profile.currency);
    setUser(profile);
    localStorage.setItem('lifeos_user', JSON.stringify(profile));
    return profile;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        loginWithGoogle,
        logout,
        updateUser,
        changePassword,
        deleteAccount,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
