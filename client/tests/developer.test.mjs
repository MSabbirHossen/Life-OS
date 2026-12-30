import test from 'node:test';
import assert from 'node:assert/strict';
import { ACADEMY, CHATS, EMAIL, PROFILES, SOURCE_URL } from '../src/config/developer.js';
import { en } from '../src/i18n/en.js';
import { bn } from '../src/i18n/bn.js';
import { ar } from '../src/i18n/ar.js';

test('the contact links open a chat or an email', () => {
  const link = Object.fromEntries(CHATS.map((chat) => [chat.id, chat.link]));
  assert.match(link.whatsapp, /^https:\/\/wa\.me\/\d+$/);
  assert.equal(link.email, `mailto:${EMAIL}`);
  for (const url of [...PROFILES.map((p) => p.link), link.telegram, SOURCE_URL, ACADEMY.site]) assert.equal(new URL(url).protocol, 'https:');
});

test('every link has its text in each language', () => {
  for (const { developer } of [en, bn, ar]) {
    for (const { id } of [...CHATS, ...PROFILES]) assert.ok(developer.links[id], id);
  }
});
