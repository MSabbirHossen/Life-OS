// Asks the user to let Life OS read their Google Calendar.
import { GoogleSignIn } from '@capawesome/capacitor-google-sign-in';
import { CALENDAR_SCOPE } from './googleCalendar';
import { isIosApp, isNativeApp } from './platform';

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
// iOS also needs its own client ID (docs/mobile/IOS-SETUP.md).
export const canImportGoogle = Boolean(clientId && (!isIosApp || import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID));

const failure = (code) => Object.assign(new Error(code), { code });

const askInBrowser = (email) =>
  new Promise((resolve, reject) => {
    const oauth = window.google?.accounts?.oauth2;
    if (!oauth) throw failure('offline');
    oauth
      .initTokenClient({
        client_id: clientId,
        scope: CALENDAR_SCOPE,
        login_hint: email,
        callback: (res) => {
          if (res.access_token && oauth.hasGrantedAllScopes(res, CALENDAR_SCOPE)) resolve(res.access_token);
          else reject(failure('denied'));
        },
        error_callback: (err) => (err?.type === 'popup_closed' ? resolve(null) : reject(failure(err?.type === 'popup_failed_to_open' ? 'popup' : 'failed'))),
      })
      .requestAccessToken();
  });

// Call it from a click: browsers block the window otherwise. Resolves to null
// when the user closes it.
export const askForCalendar = async (email) => {
  if (!isNativeApp) return askInBrowser(email);
  await GoogleSignIn.initialize({ clientId });
  try {
    return (await GoogleSignIn.authorize({ scopes: [CALENDAR_SCOPE] })).accessToken;
  } catch (err) {
    if (['AUTHORIZATION_CANCELED', 'SIGN_IN_CANCELED'].includes(err?.code)) return null;
    throw err;
  }
};
