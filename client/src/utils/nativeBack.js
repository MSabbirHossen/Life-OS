// Android hardware/gesture back handling, kept free of React and Capacitor so
// it can be unit tested.
//
// Open overlays (the navigation drawer, modals) register a close handler. The
// most recently opened overlay closes first; with none open, back navigates
// within the app, and at a top-level screen the app goes to the background
// (the Android convention) instead of exiting.

const handlers = [];

export const pushBackHandler = (handler) => {
  const entry = { handler };
  handlers.push(entry);
  return () => {
    const index = handlers.indexOf(entry);
    if (index !== -1) handlers.splice(index, 1);
  };
};

// Runs the newest overlay handler, if any. Returns true when one handled it.
export const runTopBackHandler = () => {
  const top = handlers[handlers.length - 1];
  if (!top) return false;
  top.handler();
  return true;
};

export const backHandlerCount = () => handlers.length;

export const ROOT_PATHS = ['/', '/dashboard', '/login', '/register'];

// 'minimize' | 'back' | 'home'
export const decideBackAction = ({ pathname, canGoBack }) => {
  if (ROOT_PATHS.includes(pathname)) return 'minimize';
  if (canGoBack) return 'back';
  return 'home';
};

// SystemBars style names (Capacitor SystemBarsStyle values). "DARK" means
// light icons for a dark background.
export const systemBarStyleForTheme = (theme) => (theme === 'dark' ? 'DARK' : 'LIGHT');
