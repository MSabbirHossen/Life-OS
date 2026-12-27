import test from 'node:test';
import assert from 'node:assert/strict';
import { CHATS, EMAIL, PROFILES, TOPICS, VENTURES, emailUrl, whatsAppUrl } from '../src/config/developer.js';
import { en } from '../src/i18n/en.js';
import { bn } from '../src/i18n/bn.js';
import { ar } from '../src/i18n/ar.js';

test('a message is carried whole into WhatsApp and email', () => {
  const text = 'Life OS: Bug report\n\n5 + 5 = 10 & "50%"? #হ্যাঁ';
  assert.equal(new URL(whatsAppUrl(text)).searchParams.get('text'), text);
  const mail = new URL(emailUrl('Life OS: Bug', text));
  assert.equal(mail.pathname, EMAIL);
  assert.equal(mail.searchParams.get('body'), text);
  assert.equal(mail.searchParams.get('subject'), 'Life OS: Bug');
  assert.doesNotMatch(emailUrl('a b', ''), /\+|body/); // mail apps show a + as it is
});

test('without a message the links open an empty chat', () => {
  assert.match(whatsAppUrl(), /^https:\/\/wa\.me\/\d+$/);
  assert.equal(emailUrl(), `mailto:${EMAIL}`);
});

test('every link and topic has its text in each language', () => {
  for (const { developer } of [en, bn, ar]) {
    for (const { id } of [...CHATS, ...PROFILES]) assert.ok(developer.links[id], id);
    for (const { id } of [...PROFILES, ...VENTURES]) assert.ok(developer.about[id], id);
    for (const id of TOPICS) assert.ok(developer.topics[id] && developer.placeholders[id], id);
  }
});
