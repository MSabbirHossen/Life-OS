import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLoadFailure } from '../src/utils/loadError.js';

test('network errors (no response) are load failures', () => {
  assert.equal(isLoadFailure(new Error('Network Error')), true);
  assert.equal(isLoadFailure({ code: 'ECONNABORTED' }), true);
  assert.equal(isLoadFailure(undefined), true);
});

test('server errors and rate limiting are load failures', () => {
  for (const status of [500, 502, 503, 504, 429, 404]) {
    assert.equal(isLoadFailure({ response: { status } }), true, String(status));
  }
});

test('guest and expired-session responses are not shown as load errors', () => {
  for (const status of [401, 403]) {
    assert.equal(isLoadFailure({ response: { status } }), false, String(status));
  }
});

test('other client errors are not shown as load errors', () => {
  assert.equal(isLoadFailure({ response: { status: 400 } }), false);
});
