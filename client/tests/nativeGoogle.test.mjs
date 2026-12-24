import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getGoogleIdToken, googleErrorMessage } from '../src/utils/nativeGoogle.js';

const WEB_ID = 'web-id.apps.googleusercontent.com';
const failWith = (code) => ({
  initialize: async () => {},
  signIn: async () => { throw Object.assign(new Error('native'), { code }); },
});

test('initializes with the web client ID, then returns the ID token', async () => {
  const calls = [];
  const plugin = {
    initialize: async (opts) => { calls.push(opts); },
    signIn: async () => { calls.push('signIn'); return { idToken: 'token' }; },
  };
  assert.equal(await getGoogleIdToken(plugin, WEB_ID), 'token');
  assert.deepEqual(calls, [{ clientId: WEB_ID }, 'signIn']);
});

test('closing the account picker is not an error', async () => {
  assert.equal(await getGoogleIdToken(failWith('SIGN_IN_CANCELED'), WEB_ID), null);
});

test('other failures and a missing token are reported', async () => {
  await assert.rejects(getGoogleIdToken(failWith('NO_CREDENTIAL_AVAILABLE'), WEB_ID));
  await assert.rejects(getGoogleIdToken({ initialize: async () => {}, signIn: async () => ({}) }, WEB_ID));
});

test('each failure has its own message', () => {
  assert.equal(googleErrorMessage({ code: 'NO_CREDENTIAL_AVAILABLE' })[0], 'auth.googleNoAccount');
  assert.equal(googleErrorMessage({ code: 'PROVIDER_CONFIGURATION_ERROR' })[0], 'auth.googlePlayServices');
  assert.equal(googleErrorMessage(new Error('[16] Account reauth failed.'))[0], 'auth.googleFailed');
});
