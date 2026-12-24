import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pushBackHandler,
  runTopBackHandler,
  backHandlerCount,
  decideBackAction,
  systemBarStyleForTheme,
} from '../src/utils/nativeBack.js';

test('with no overlay open, back is not consumed', () => {
  assert.equal(backHandlerCount(), 0);
  assert.equal(runTopBackHandler(), false);
});

test('the most recently opened overlay closes first', () => {
  const closed = [];
  const removeDrawer = pushBackHandler(() => closed.push('drawer'));
  const removeModal = pushBackHandler(() => closed.push('modal'));
  assert.equal(runTopBackHandler(), true);
  assert.deepEqual(closed, ['modal']);
  removeModal();
  assert.equal(runTopBackHandler(), true);
  assert.deepEqual(closed, ['modal', 'drawer']);
  removeDrawer();
  assert.equal(backHandlerCount(), 0);
});

test('removing a handler twice or out of order is safe', () => {
  const a = pushBackHandler(() => {});
  const b = pushBackHandler(() => {});
  a();
  a();
  assert.equal(backHandlerCount(), 1);
  b();
  assert.equal(backHandlerCount(), 0);
});

test('top-level screens send the app to the background', () => {
  for (const pathname of ['/', '/dashboard', '/login', '/register']) {
    assert.equal(decideBackAction({ pathname, canGoBack: true }), 'minimize');
  }
});

test('inner screens go back, or home when there is no history', () => {
  assert.equal(decideBackAction({ pathname: '/habits', canGoBack: true }), 'back');
  assert.equal(decideBackAction({ pathname: '/habits', canGoBack: false }), 'home');
});

test('system bar icons contrast with the theme', () => {
  assert.equal(systemBarStyleForTheme('dark'), 'DARK');
  assert.equal(systemBarStyleForTheme('light'), 'LIGHT');
});
