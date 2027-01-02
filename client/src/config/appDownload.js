// Where the Android app is downloaded from: the newest GitHub release of this repo.
// Every release must have the app attached under exactly these names (the zip holds
// the same app), so the links never change. Steps: docs/mobile/ANDROID-BETA-RELEASE.md, section 7.
const SOURCE_URL = 'https://github.com/sabb1rhossen/Life-OS';

export const DOWNLOAD_PATH = '/download';
export const APK_NAME = 'life-os.apk';
export const APK_URL = `${SOURCE_URL}/releases/latest/download/${APK_NAME}`;
export const ZIP_NAME = 'life-os.zip';
export const ZIP_URL = `${SOURCE_URL}/releases/latest/download/${ZIP_NAME}`;
export const RELEASES_URL = `${SOURCE_URL}/releases`;
const LATEST_RELEASE_API = `${SOURCE_URL.replace('https://github.com/', 'https://api.github.com/repos/')}/releases/latest`;

// The app in a GitHub release, or null when the release has none.
export const readRelease = (release) => {
  const find = (name) => release?.assets?.find((asset) => asset.name === name && asset.state === 'uploaded');
  const file = find(APK_NAME);
  if (!file) return null;
  return {
    version: String(release.tag_name || '').match(/\d+(\.\d+)*/)?.[0] || '',
    megabytes: file.size / 1e6,
    hasZip: Boolean(find(ZIP_NAME)),
    // Tags like v1.0-beta.1 are test versions, signed with a different key than the final app.
    isTest: /beta/i.test(release.tag_name || ''),
  };
};

// 'ready' with the version and size, 'none' when no app is out yet, or
// 'unknown' when GitHub could not be asked (offline, or its hourly limit).
export const findAndroidApp = async (fetcher = fetch) => {
  try {
    const response = await fetcher(LATEST_RELEASE_API);
    if (response.status === 404) return { status: 'none' };
    if (!response.ok) return { status: 'unknown' };
    const app = readRelease(await response.json());
    return app ? { status: 'ready', ...app } : { status: 'none' };
  } catch {
    return { status: 'unknown' };
  }
};
