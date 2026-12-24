// Google sign-in for the Android app, using the phone's own account picker.
// Google blocks its web sign-in inside the WebView. The plugin is passed in, so
// this file has no imports and can be unit-tested with node --test.

/**
 * Opens the account picker and returns a Google ID token for POST /auth/google.
 * Resolves to null when the user closes the picker.
 *
 * @param {object} plugin    GoogleSignIn from @capawesome/capacitor-google-sign-in
 * @param {string} clientId  the WEB OAuth client ID; the server checks the token against it
 */
export const getGoogleIdToken = async (plugin, clientId) => {
  await plugin.initialize({ clientId });
  try {
    const { idToken } = await plugin.signIn();
    if (!idToken) throw new Error('Google returned no ID token');
    return idToken;
  } catch (err) {
    if (err?.code === 'SIGN_IN_CANCELED') return null;
    throw err;
  }
};

// Translation key and English text for a failed native sign-in.
export const googleErrorMessage = (err) => {
  if (err?.code === 'NO_CREDENTIAL_AVAILABLE') {
    return ['auth.googleNoAccount', 'No Google account found on this phone. Add one in Settings, or sign in with email.'];
  }
  if (err?.code === 'PROVIDER_CONFIGURATION_ERROR') {
    return ['auth.googlePlayServices', 'Google Play services is missing or out of date. Update it, or sign in with email.'];
  }
  return ['auth.googleFailed', "Google sign-in didn't work. Try again, or sign in with email."];
};
