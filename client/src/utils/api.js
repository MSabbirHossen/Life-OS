import axios from 'axios';
import { Capacitor } from '@capacitor/core';
import { showLoginRequired } from './alerts';
import { resolveApiBaseUrl } from './apiConfig';
import tokenStore from './authToken';
import { syncState } from './syncState';

// Sent on window after every change the server saved.
export const CHANGE_SAVED = 'lifeos-change-saved';
const isChange = (config) => ['post', 'put', 'patch', 'delete'].includes(config?.method?.toLowerCase());

// Web dev: Vite proxy (/api -> localhost:5050). Web production: VITE_API_URL or same-origin /api.
// Native app: the HTTPS production API (see apiConfig.js).
const baseURL = resolveApiBaseUrl({
  isDev: import.meta.env.DEV,
  isNative: Capacitor.isNativePlatform(),
  env: import.meta.env,
});

const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Fast In-Memory & Session Storage Stale-While-Revalidate Cache
const memoryCache = new Map();
const CACHE_PREFIX = 'lifeos_cache_';
// GETs still waiting for an answer. Dropped after every change, like the cache.
const inFlight = new Map();

export const getLocalCache = (key) => {
  if (memoryCache.has(key)) {
    return memoryCache.get(key);
  }
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + key);
    if (raw) {
      const parsed = JSON.parse(raw);
      memoryCache.set(key, parsed);
      return parsed;
    }
  } catch (e) {
    // sessionStorage unavailable or quota exceeded
  }
  return null;
};

export const setLocalCache = (key, data, ttlMs = 120000) => {
  const item = {
    data,
    timestamp: Date.now(),
    expiresAt: Date.now() + ttlMs,
  };
  memoryCache.set(key, item);
  try {
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(item));
  } catch (e) {
    // Ignore quota errors
  }
};

export const clearApiCache = (filterPrefix = '') => {
  if (!filterPrefix) {
    memoryCache.clear();
    inFlight.clear();
    try {
      const keys = Object.keys(sessionStorage);
      keys.forEach((k) => {
        if (k.startsWith(CACHE_PREFIX)) sessionStorage.removeItem(k);
      });
    } catch (e) {}
  } else {
    for (const k of memoryCache.keys()) {
      if (k.includes(filterPrefix)) memoryCache.delete(k);
    }
    try {
      const keys = Object.keys(sessionStorage);
      keys.forEach((k) => {
        if (k.startsWith(CACHE_PREFIX) && k.includes(filterPrefix)) {
          sessionStorage.removeItem(k);
        }
      });
    } catch (e) {}
  }
};

// For data that two parts of the screen load at the same moment: they share one request.
api.getShared = (url) => {
  if (!inFlight.has(url)) {
    const request = api.get(url).finally(() => {
      if (inFlight.get(url) === request) inFlight.delete(url);
    });
    inFlight.set(url, request);
  }
  return inFlight.get(url);
};

// SWR (Stale-While-Revalidate) fetch helper: returns instant cache if available, then updates in background
api.getCached = async (url, config = {}) => {
  const ttl = config.ttl || 120000;
  const forceFresh = config.forceFresh || false;
  const cacheKey = url;

  const cached = getLocalCache(cacheKey);

  // If not forcing fresh and cache exists
  if (!forceFresh && cached) {
    const isStale = Date.now() > cached.expiresAt;
    // If fresh, return cached data directly
    if (!isStale) {
      return { data: cached.data, fromCache: true };
    }
  }

  // Fetch fresh data
  try {
    const res = await api.get(url, config);
    setLocalCache(cacheKey, res.data, ttl);
    return { data: res.data, fromCache: false };
  } catch (err) {
    // Fall back to cached copy if offline/network fails
    if (cached) {
      return { data: cached.data, fromCache: true, isFallback: true };
    }
    throw err;
  }
};

// Request Interceptor: Attach JWT token if present in localStorage
api.interceptors.request.use(
  (config) => {
    const token = tokenStore.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (isChange(config)) syncState.started();
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle auth errors and auto-invalidate cache on mutations
api.interceptors.response.use(
  (response) => {
    // Auto invalidate relevant cache on modifying requests (POST, PUT, DELETE, PATCH)
    if (isChange(response.config)) {
      clearApiCache();
      // The account's revision after this change, so it isn't taken for another device's.
      syncState.finished(Number(response.headers?.['x-sync-revision']));
      window.dispatchEvent(new Event(CHANGE_SAVED));
    }
    return response;
  },
  (error) => {
    if (isChange(error.config)) syncState.finished();

    // Only handle genuine 401 authentication rejections on protected routes
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      const url = error.config?.url || '';
      const method = error.config?.method?.toLowerCase();
      const isAuthAttempt =
        url.includes('/auth/login') ||
        url.includes('/auth/register') ||
        url.includes('/auth/google');

      // A request sent before the password was changed says nothing about the new token.
      const hadToken = tokenStore.hasToken() && error.config?.headers?.Authorization === `Bearer ${tokenStore.getToken()}`;

      // If user had a token that is now invalid/expired, reset credentials
      if (hadToken && !isAuthAttempt) {
        tokenStore.clearToken();
        localStorage.removeItem('lifeos_user');
        clearApiCache();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('lifeos-session-expired'));
        }
      }

      // If a guest attempted a mutation without being logged in, ask them to sign in
      if (!isAuthAttempt && ['post', 'put', 'patch', 'delete'].includes(method)) {
        showLoginRequired();
      }
    }
    return Promise.reject(error);
  }
);

export default api;

