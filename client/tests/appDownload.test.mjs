import test from 'node:test';
import assert from 'node:assert/strict';
import { APK_URL, ZIP_URL, findAndroidApp, readRelease } from '../src/config/appDownload.js';

const release = { tag_name: 'v1.2', assets: [{ name: 'life-os.apk', state: 'uploaded', size: 31_900_000 }] };
const answer = (status, body) => async () => ({ status, ok: status < 400, json: async () => body });

test('the link always points at the newest release', () => {
  assert.equal(APK_URL, 'https://github.com/MSabbirHossen/Life-OS/releases/latest/download/life-os.apk');
  assert.equal(ZIP_URL, 'https://github.com/MSabbirHossen/Life-OS/releases/latest/download/life-os.zip');
});

test('a release with the app gives its version and size', async () => {
  assert.deepEqual(await findAndroidApp(answer(200, release)), { status: 'ready', version: '1.2', megabytes: 31.9, hasZip: false, isTest: false });
});

test('the zip and the test version are recognised', () => {
  const zip = { name: 'life-os.zip', state: 'uploaded', size: 1 };
  const beta = readRelease({ tag_name: 'v1.0-beta.1', assets: [...release.assets, zip] });
  assert.deepEqual([beta.version, beta.hasZip, beta.isTest], ['1.0', true, true]);
});

test('no release, or one without the app, means it is not out yet', async () => {
  assert.equal((await findAndroidApp(answer(404))).status, 'none');
  assert.equal((await findAndroidApp(answer(200, { ...release, assets: [] }))).status, 'none');
  assert.equal(readRelease({ assets: [{ ...release.assets[0], name: 'other.apk' }] }), null);
});

test('when GitHub cannot be asked, the page does not claim there is no app', async () => {
  assert.equal((await findAndroidApp(answer(403))).status, 'unknown');
  assert.equal((await findAndroidApp(async () => { throw new Error('offline'); })).status, 'unknown');
});
