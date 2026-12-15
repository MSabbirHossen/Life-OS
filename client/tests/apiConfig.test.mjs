import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveApiBaseUrl, PRODUCTION_API_URL } from '../src/utils/apiConfig.js';

test('web development uses the Vite proxy', () => {
  assert.equal(resolveApiBaseUrl({ isDev: true, isNative: false, env: { VITE_API_URL: 'https://x.example/api' } }), '/api');
});

test('web production keeps the existing VITE_API_URL or same-origin behaviour', () => {
  assert.equal(resolveApiBaseUrl({ isDev: false, isNative: false, env: {} }), '/api');
  assert.equal(
    resolveApiBaseUrl({ isDev: false, isNative: false, env: { VITE_API_URL: 'https://api.example/api' } }),
    'https://api.example/api'
  );
});

test('native release builds default to the HTTPS production API', () => {
  const url = resolveApiBaseUrl({ isDev: false, isNative: true, env: {} });
  assert.equal(url, PRODUCTION_API_URL);
  assert.match(url, /^https:\/\//);
});

test('native release builds never use a relative, localhost or plain-HTTP URL', () => {
  for (const bad of ['http://localhost:5000/api', 'http://192.168.1.5:5000/api', '/api']) {
    const url = resolveApiBaseUrl({ isDev: false, isNative: true, env: { VITE_NATIVE_API_URL: bad } });
    assert.equal(url, PRODUCTION_API_URL, bad);
  }
  // The web VITE_API_URL is not used for native builds.
  assert.equal(
    resolveApiBaseUrl({ isDev: false, isNative: true, env: { VITE_API_URL: '/api' } }),
    PRODUCTION_API_URL
  );
});

test('native release builds accept an explicit HTTPS override (e.g. staging)', () => {
  assert.equal(
    resolveApiBaseUrl({ isDev: false, isNative: true, env: { VITE_NATIVE_API_URL: 'https://staging.example/api' } }),
    'https://staging.example/api'
  );
});

test('native development never defaults to production', () => {
  assert.equal(resolveApiBaseUrl({ isDev: true, isNative: true, env: {} }), '/api');
  assert.equal(
    resolveApiBaseUrl({ isDev: true, isNative: true, env: { VITE_NATIVE_API_URL: 'http://192.168.1.5:5000/api' } }),
    'http://192.168.1.5:5000/api'
  );
});
