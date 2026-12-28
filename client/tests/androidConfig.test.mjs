// Guards the Android security and identity settings, so a regenerated or
// edited native project cannot silently turn backups or cleartext back on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const manifest = read('android/app/src/main/AndroidManifest.xml');
const extractionRules = read('android/app/src/main/res/xml/data_extraction_rules.xml');
const capConfig = JSON.parse(read('capacitor.config.json'));
const appGradle = read('android/app/build.gradle');
const strings = read('android/app/src/main/res/values/strings.xml');
const gitignore = read('android/.gitignore');

const BACKUP_DOMAINS = [
  'root', 'file', 'database', 'sharedpref', 'external',
  'device_root', 'device_file', 'device_database', 'device_sharedpref',
];

test('app identity matches the approved values', () => {
  assert.equal(capConfig.appId, 'com.msabbirhossen.lifeos');
  assert.equal(capConfig.appName, 'Life OS');
  assert.match(appGradle, /applicationId "com\.msabbirhossen\.lifeos"/);
  assert.match(appGradle, /namespace = "com\.msabbirhossen\.lifeos"/);
  assert.match(strings, /<string name="app_name">Life OS<\/string>/);
});

test('app backup is disabled', () => {
  assert.match(manifest, /android:allowBackup="false"/);
  assert.match(manifest, /android:fullBackupContent="false"/);
  assert.match(manifest, /android:dataExtractionRules="@xml\/data_extraction_rules"/);
});

test('Android 12+ cloud backup and device transfer exclude every domain', () => {
  for (const section of ['cloud-backup', 'device-transfer']) {
    const body = extractionRules.match(new RegExp(`<${section}>([\\s\\S]*?)</${section}>`))?.[1];
    assert.ok(body, `missing <${section}>`);
    assert.doesNotMatch(body, /<include/, `<${section}> must not include anything`);
    for (const domain of BACKUP_DOMAINS) {
      assert.match(body, new RegExp(`<exclude domain="${domain}" path="\\." />`), `${section} must exclude ${domain}`);
    }
  }
});

test('cleartext traffic and mixed content are off', () => {
  assert.match(manifest, /android:usesCleartextTraffic="false"/);
  assert.equal(capConfig.android?.allowMixedContent, false);
  assert.equal(capConfig.server?.androidScheme, 'https');
  assert.equal(capConfig.server?.url, undefined, 'a live-reload server URL must not be committed');
  assert.equal(capConfig.server?.cleartext, undefined);
});

test('the app requests only the Internet permission itself', () => {
  const permissions = [...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(permissions, ['android.permission.INTERNET']);
});

test('the widget is registered and other apps cannot call it', () => {
  const receiver = manifest.match(/<receiver[\s\S]*?<\/receiver>/)?.[0];
  assert.match(receiver, /android:name="\.LifeWidget"/);
  assert.match(receiver, /android:exported="false"/);
  assert.match(receiver, /@xml\/life_widget_info/);
  // The countdown notification comes back after a restart and an update.
  assert.match(receiver, /BOOT_COMPLETED/);
  assert.match(receiver, /MY_PACKAGE_REPLACED/);
});

test('signing material is ignored by Git', () => {
  for (const pattern of ['*.jks', '*.keystore', 'keystore.properties', 'local.properties']) {
    assert.ok(gitignore.split('\n').includes(pattern), `${pattern} must be in android/.gitignore`);
  }
});

test('release signing reads its passwords from the ignored file only', () => {
  assert.match(appGradle, /rootProject\.file\('keystore\.properties'\)/);
  assert.doesNotMatch(appGradle, /(storePassword|keyPassword)[\s=]+['"]/);
  assert.match(appGradle, /signingConfig signingConfigs\.findByName\('release'\)/);
  const example = read('android/keystore.properties.example');
  for (const name of ['storePassword', 'keyPassword']) assert.match(example, new RegExp(`^${name}=$`, 'm'));
});

test('launcher icon and splash use the Life OS vector mark', async () => {
  const { readdirSync } = await import('node:fs');
  const res = new URL('../android/app/src/main/res/', import.meta.url);
  for (const name of ['ic_launcher', 'ic_launcher_round']) {
    const icon = read(`android/app/src/main/res/mipmap-anydpi/${name}.xml`);
    assert.match(icon, /<background android:drawable="@drawable\/ic_launcher_background" \/>/);
    assert.match(icon, /<foreground android:drawable="@drawable\/ic_launcher_foreground" \/>/);
    assert.match(icon, /<monochrome android:drawable="@drawable\/ic_launcher_monochrome" \/>/);
  }
  const styles = read('android/app/src/main/res/values/styles.xml');
  assert.match(styles, /windowSplashScreenAnimatedIcon">@drawable\/ic_launcher_foreground/);
  assert.match(styles, /postSplashScreenTheme">@style\/AppTheme\.NoActionBar/);
  // No leftover template (Capacitor-branded) bitmaps.
  const pngs = readdirSync(res, { recursive: true }).filter((f) => String(f).endsWith('.png'));
  assert.deepEqual(pngs, []);
  // The splash plugin must hold the launch splash, but never indefinitely.
  const splash = capConfig.plugins?.SplashScreen;
  assert.ok(splash.launchShowDuration > 0 && splash.launchShowDuration <= 5000);
  assert.equal(splash.launchAutoHide, true);
});

test('Life OS is offered when another app adds an event or opens an event file', () => {
  const filters = [...manifest.matchAll(/<intent-filter>[\s\S]*?<\/intent-filter>/g)].map((m) => m[0]);
  const filterFor = (action) => filters.find((f) => f.includes(`"android.intent.action.${action}"`)) || '';
  assert.match(filterFor('INSERT'), /android\.intent\.category\.DEFAULT/);
  assert.match(filterFor('INSERT'), /vnd\.android\.cursor\.dir\/event/);
  for (const action of ['VIEW', 'SEND']) assert.match(filterFor(action), /text\/calendar/);
});
