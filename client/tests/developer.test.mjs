import test from 'node:test';
import assert from 'node:assert/strict';
import { CHATS, PROFILES, PROJECTS } from '../src/components/developer/developerData.js';
import { TEXT } from '../src/components/developer/developerText.js';

test('the contact links open a chat or an email', () => {
  const link = Object.fromEntries(CHATS.map((chat) => [chat.id, chat.link]));
  assert.match(link.whatsapp, /^https:\/\/wa\.me\/\d+$/);
  assert.match(link.email, /^mailto:\S+@\S+$/);
  for (const url of [...PROFILES.map((p) => p.link), link.telegram, ...PROJECTS.map((p) => p.site)]) assert.equal(new URL(url).protocol, 'https:');
});

test('every link has its text in each language', () => {
  for (const lang of ['en', 'bn', 'ar']) {
    for (const { id } of [...CHATS, ...PROFILES]) assert.ok(TEXT[lang].links[id], `${lang} ${id}`);
  }
});

test('projects open their live site, not the code', () => {
  for (const { site } of PROJECTS) assert.notEqual(new URL(site).hostname, 'github.com');
});
