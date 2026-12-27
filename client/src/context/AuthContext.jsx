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

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token, ...userData } = res.data;
    const savedCurrency = localStorage.getItem('lifeos_currency');
    if (!userData.currency && savedCurrency) {
      userData.currency = savedCurrency;
    } else if (userData.currency) {
      localStorage.setItem('lifeos_currency', userData.currency);
    }
    await tokenStore.setToken(token);
    localStorage.setItem('lifeos_user', JSON.stringify(userData));
    setUser(userData);
    fetchFastingData();
    return res.data;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    const { token, ...userData } = res.data;
    const savedCurrency = localStorage.getItem('lifeos_currency');
    if (!userData.currency && savedCurrency) {
      userData.currency = savedCurrency;
    } else if (userData.currency) {
      localStorage.setItem('lifeos_currency', userData.currency);
    }
    await tokenStore.setToken(token);
    localStorage.setItem('lifeos_user', JSON.stringify(userData));
    setUser(userData);
    fetchFastingData();
    return res.data;
  };

  const loginWithGoogle = async (credentialOrParams) => {
    let payload = {};
    if (typeof credentialOrParams === 'object' && credentialOrParams !== null) {
      payload = credentialOrParams;
    } else {
      payload = { credential: credentialOrParams };
    }
    const res = await api.post('/auth/google', payload);
    const { token, ...userData } = res.data;
    const savedCurrency = localStorage.getItem('lifeos_currency');
    if (!userData.currency && savedCurrency) {
      userData.currency = savedCurrency;
    } else if (userData.currency) {
      localStorage.setItem('lifeos_currency', userData.currency);
    }
    await tokenStore.setToken(token);
    localStorage.setItem('lifeos_user', JSON.stringify(userData));
    setUser(userData);
    fetchFastingData();
    return res.data;
  };

  const logout = () => {
    clearApiCache();
    tokenStore.clearToken();
    localStorage.removeItem('lifeos_user');
    clearSavedToday(localStorage);
    setUser(null);
  };

  const updateUser = async (updatedData) => {
    if (updatedData.currency) {
      localStorage.setItem('lifeos_currency', updatedData.currency);
    }
    try {
      const res = await api.put('/auth/profile', updatedData);
      const { token: _token, ...profile } = res.data;
      const savedCurrency = localStorage.getItem('lifeos_currency');
      const merged = {
        ...profile,
        currency: profile.currency || updatedData.currency || savedCurrency || 'USD',
      };
      setUser(merged);
      localStorage.setItem('lifeos_user', JSON.stringify(merged));
      return merged;
    } catch (err) {
      console.warn('Backend update notice (updating local state):', err.message);
      const currentUser = JSON.parse(localStorage.getItem('lifeos_user') || '{}');
      const savedCurrency = localStorage.getItem('lifeos_currency');
      const merged = {
        ...currentUser,
        ...updatedData,
        currency: updatedData.currency || currentUser.currency || savedCurrency || 'USD',
      };
      setUser(merged);
      localStorage.setItem('lifeos_user', JSON.stringify(merged));
      return merged;
    }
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
