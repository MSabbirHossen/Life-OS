import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTokenStore, TOKEN_KEY, USER_KEY } from '../src/utils/tokenStore.js';

const memoryStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
};

const fakeSecure = ({ initial = {}, failGet = false, failSet = false } = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    async get({ key }) {
      if (failGet || !data.has(key)) throw new Error('Item with given key does not exist');
      return { value: data.get(key) };
    },
    async set({ key, value }) {
      if (failSet) throw new Error('keystore unavailable');
      data.set(key, value);
      return { value: true };
    },
    async remove({ key }) {
      if (!data.has(key)) throw new Error('Item with given key does not exist');
      data.delete(key);
      return { value: true };
    },
  };
};

const silent = { error() {} };

test('web: reads, writes and clears the token in localStorage', async () => {
  const web = memoryStorage();
  const store = createTokenStore({ isNative: false, webStorage: web });
  await store.init();
  assert.equal(store.getToken(), null);
  await store.setToken('abc');
  assert.equal(web.getItem(TOKEN_KEY), 'abc');
  assert.equal(store.getToken(), 'abc');
  await store.clearToken();
  assert.equal(web.getItem(TOKEN_KEY), null);
  assert.equal(store.hasToken(), false);
});

test('native: requires a secure storage backend', () => {
  assert.throws(() => createTokenStore({ isNative: true, webStorage: memoryStorage() }));
});

test('native: never writes the token to plain storage', async () => {
  const web = memoryStorage();
  const secure = fakeSecure();
  const store = createTokenStore({ isNative: true, webStorage: web, secureStorage: secure });
  await store.init();
  await store.setToken('jwt-1');
  assert.equal(web.getItem(TOKEN_KEY), null);
  assert.equal(secure.data.get(TOKEN_KEY), 'jwt-1');
  assert.equal(store.getToken(), 'jwt-1');
});

test('native: init loads a saved token into memory for synchronous reads', async () => {
  const secure = fakeSecure({ initial: { [TOKEN_KEY]: 'saved' } });
  const store = createTokenStore({ isNative: true, webStorage: memoryStorage(), secureStorage: secure });
  assert.equal(store.isInitialized(), false);
  assert.equal(store.getToken(), null);
  await store.init();
  assert.equal(store.isInitialized(), true);
  assert.equal(store.getToken(), 'saved');
});

test('native: migrates a legacy localStorage token and removes the plain copy', async () => {
  const web = memoryStorage({ [TOKEN_KEY]: 'legacy', [USER_KEY]: '{"name":"A"}' });
  const secure = fakeSecure();
  const store = createTokenStore({ isNative: true, webStorage: web, secureStorage: secure });
  await store.init();
  assert.equal(web.getItem(TOKEN_KEY), null);
  assert.equal(secure.data.get(TOKEN_KEY), 'legacy');
  assert.equal(store.getToken(), 'legacy');
  assert.equal(web.getItem(USER_KEY), '{"name":"A"}');
});

test('native: a failed migration drops the plain token and starts logged out', async () => {
  const web = memoryStorage({ [TOKEN_KEY]: 'legacy', [USER_KEY]: '{}' });
  const store = createTokenStore({
    isNative: true,
    webStorage: web,
    secureStorage: fakeSecure({ failSet: true }),
    logger: silent,
  });
  await store.init();
  assert.equal(web.getItem(TOKEN_KEY), null);
  assert.equal(web.getItem(USER_KEY), null);
  assert.equal(store.getToken(), null);
});

test('native: undecryptable secure data is treated as logged out', async () => {
  const web = memoryStorage({ [USER_KEY]: '{"name":"A"}' });
  const secure = fakeSecure({ initial: { [TOKEN_KEY]: 'x' }, failGet: true });
  const store = createTokenStore({ isNative: true, webStorage: web, secureStorage: secure });
  await store.init();
  assert.equal(store.getToken(), null);
  assert.equal(secure.data.has(TOKEN_KEY), false);
  assert.equal(web.getItem(USER_KEY), null);
});

test('native: clearToken removes the token from memory and secure storage', async () => {
  const secure = fakeSecure({ initial: { [TOKEN_KEY]: 'saved' } });
  const store = createTokenStore({ isNative: true, webStorage: memoryStorage(), secureStorage: secure });
  await store.init();
  await store.clearToken();
  assert.equal(store.getToken(), null);
  assert.equal(secure.data.has(TOKEN_KEY), false);
  await store.clearToken(); // clearing twice is harmless
});

test('native: a secure write failure keeps the in-memory session', async () => {
  const store = createTokenStore({
    isNative: true,
    webStorage: memoryStorage(),
    secureStorage: fakeSecure({ failSet: true }),
    logger: silent,
  });
  await store.init();
  await store.setToken('jwt');
  assert.equal(store.getToken(), 'jwt');
});

test('setToken with an empty value clears the session', async () => {
  const secure = fakeSecure({ initial: { [TOKEN_KEY]: 'saved' } });
  const store = createTokenStore({ isNative: true, webStorage: memoryStorage(), secureStorage: secure });
  await store.init();
  await store.setToken('');
  assert.equal(store.getToken(), null);
  assert.equal(secure.data.has(TOKEN_KEY), false);
});
