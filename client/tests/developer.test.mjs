import test from 'node:test';
import assert from 'node:assert/strict';
import { CHATS, PROFILES, PROJECTS, messageLink } from '../src/components/developer/developerData.js';
import { TEXT } from '../src/components/developer/developerText.js';

test('the contact links open a chat or an email', () => {
  const link = Object.fromEntries(CHATS.map((chat) => [chat.id, chat.link]));
  assert.match(link.whatsapp, /^https:\/\/wa\.me\/\d+$/);
  assert.match(link.email, /^mailto:\S+@\S+$/);
  for (const url of [...PROFILES.map((p) => p.link), link.telegram, ...PROJECTS.map((p) => p.site)]) assert.equal(new URL(url).protocol, 'https:');
});

test('the name is written in the script of each language', () => {
  assert.match(TEXT.en.name, /^[A-Za-z. ]+$/);
  assert.match(TEXT.bn.name, /^[\p{Script=Bengali}. ]+$/u);
  assert.match(TEXT.ar.name, /^[\p{Script=Arabic} ]+$/u);
});

test('every link has its text in each language', () => {
  for (const lang of ['en', 'bn', 'ar']) {
    for (const { id } of [...CHATS, ...PROFILES]) assert.ok(TEXT[lang].links[id], `${lang} ${id}`);
  }
});

test('projects open their live site, not the code', () => {
  for (const { site } of PROJECTS) assert.notEqual(new URL(site).hostname, 'github.com');
});

test('a message keeps its lines and signs in both apps', () => {
  const message = 'সালাম & hello?\nSecond line';
  const whatsapp = new URL(messageLink('https://wa.me/880', 'Message from X', message));
  assert.equal(whatsapp.searchParams.get('text'), `Message from X\n\n${message}`);
  const email = new URL(messageLink('mailto:a@b.co', 'Message from X', message));
  assert.equal(email.pathname, 'a@b.co');
  assert.equal(email.searchParams.get('subject'), 'Message from X');
  assert.equal(email.searchParams.get('body'), message.replace('\n', '\r\n'));
});
