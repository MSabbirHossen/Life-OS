import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';
import { getTranslation } from '../i18n';
import { serverMessage } from '../i18n/serverMessages';

// These helpers run outside React, so they read the language from <html lang>.
const language = () => document.documentElement.lang || 'en';
const t = (key, fallback) => getTranslation(language(), key, fallback);

/**
 * Helper to get active theme color tokens dynamically
 */
export const getThemeColors = () => {
  const root = document.documentElement;
  const isDark =
    root.getAttribute('data-theme') === 'dark' ||
    (!root.getAttribute('data-theme') &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return {
    isDark,
    background: isDark ? '#18181B' : '#FFFFFF',
    color: isDark ? '#F8FAFC' : '#0F172A',
    borderColor: isDark ? '#27272A' : '#E2E8F0',
    mutedColor: isDark ? '#94A3B8' : '#64748B',
    confirmBg: isDark ? '#6366F1' : '#4F46E5',
    dangerBg: isDark ? '#EF4444' : '#DC2626',
    cancelBg: isDark ? '#27272A' : '#F1F5F9',
    cancelColor: isDark ? '#E2E8F0' : '#475569',
  };
};

const swalTexts = () => ({
  closeButtonAriaLabel: t('common.close', 'Close'),
  cancelButtonText: t('common.cancel', 'Cancel'),
  denyButtonText: t('common.cancel', 'Cancel'),
});

/**
 * Base Modal Alert Options for Centered Dialogs
 */
const getSwalBaseOptions = () => {
  const theme = getThemeColors();
  return {
    background: theme.background,
    color: theme.color,
    backdrop: theme.isDark ? 'rgb(6 5 12 / 0.68)' : 'rgb(29 26 46 / 0.5)',
    customClass: {
      popup: 'lifeos-swal-popup',
      title: 'lifeos-swal-title',
      htmlContainer: 'lifeos-swal-text',
      confirmButton: 'lifeos-swal-confirm-btn',
      cancelButton: 'lifeos-swal-cancel-btn',
      denyButton: 'lifeos-swal-deny-btn',
      actions: 'lifeos-swal-actions',
    },
    buttonsStyling: false,
    ...swalTexts(),
  };
};

const svg = (paths) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICONS = {
  trash: svg('<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  alert: svg('<path d="M12 8v5"/><path d="M12 16.5h.01"/><circle cx="12" cy="12" r="9.5"/>'),
  offline: svg('<path d="M12 20h.01"/><path d="M8.5 16.4a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.7"/><path d="M19 12.9a10 10 0 0 0-2-1.5"/><path d="M2 8.8a15 15 0 0 1 4.2-2.6"/><path d="M22 8.8a15 15 0 0 0-11.3-3.8"/><path d="m2 2 20 20"/>'),
  bell: svg('<path d="M10.3 21a2 2 0 0 0 3.4 0"/><path d="M17 17H4a1 1 0 0 1-.7-1.7C4.6 14 6 12.5 6 8a6 6 0 0 1 .3-1.8"/><path d="M8.7 3A6 6 0 0 1 18 8c0 2.6.5 4.4 1.2 5.7"/><path d="m2 2 20 20"/>'),
  user: svg('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
  pencil: svg('<path d="M21.2 6.8a1 1 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8L2 21.4a.5.5 0 0 0 .6.6l4.4-1.3a2 2 0 0 0 .8-.5z"/><path d="m15 5 4 4"/>'),
};

/*
 * Two kinds of message, both drawn like the app's modals:
 *  - a note says something worked. It takes no focus, lets taps through to the
 *    page and leaves by itself, or at the next tap.
 *  - a dialog says something the user has to know or decide. It stays until answered.
 */

// The dialog on screen, as a promise. Whatever comes next waits for its answer.
let openDialog = null;
let openDialogKey = '';
let lastNote = 0;

const showDialog = async (key, options) => {
  // The same failure twice (two requests, both offline) is said once.
  if (openDialog && key && key === openDialogKey) return openDialog;
  while (openDialog) await openDialog;
  const dialog = Swal.fire({
    ...getSwalBaseOptions(),
    // Modal keeps the page still and in place by itself.
    scrollbarPadding: false,
    heightAuto: false,
    ...options,
  });
  openDialog = dialog;
  openDialogKey = key;
  try {
    return await dialog;
  } finally {
    openDialog = null;
    openDialogKey = '';
  }
};

const showNote = async ({ title, text = '', icon = 'check', tone = 'teal', action = null }) => {
  const turn = ++lastNote;
  while (openDialog) await openDialog;
  // Only the newest note is worth showing after a wait.
  if (turn !== lastNote) return;

  // The next tap puts the note away, and still does what it was meant to do.
  let popup;
  const onTap = (e) => {
    if (!popup.contains(e.target)) Swal.close();
  };
  const result = await Swal.fire({
    ...swalTexts(),
    toast: true,
    position: 'center',
    icon: 'success',
    iconHtml: ICONS[icon],
    // Set as text: a title can be something the user wrote.
    titleText: title,
    text: text || undefined,
    showConfirmButton: Boolean(action),
    confirmButtonText: action?.label,
    buttonsStyling: false,
    // Long enough to read.
    timer: Math.min(6000, (action ? 3000 : 1400) + (title.length + text.length) * 35),
    customClass: {
      popup: 'lifeos-swal-note-popup',
      icon: `lifeos-swal-icon lifeos-swal-icon-${tone}`,
      title: 'lifeos-swal-title',
      htmlContainer: 'lifeos-swal-text',
      actions: 'lifeos-swal-actions',
      confirmButton: 'lifeos-swal-confirm-btn',
    },
    didOpen: (el) => {
      popup = el;
      document.addEventListener('pointerdown', onTap, true);
    },
    willClose: () => document.removeEventListener('pointerdown', onTap, true),
  });
  document.removeEventListener('pointerdown', onTap, true);
  if (result.isConfirmed) action.run();
};

const goToSignIn = () => {
  window.location.href = '/login';
};

/** Something worked. With a `title`, the message goes under it. */
export const showSuccessToast = (message, title = '') =>
  showNote(title ? { title, text: message } : { title: message });

/** Something failed. Stays until read, so it can't be missed. */
export const showErrorToast = (message, title = t('toast.errorTitle', "That didn't work"), icon = 'alert') =>
  showDialog(`error:${message}`, {
    icon: 'error',
    iconHtml: ICONS[icon],
    titleText: title,
    text: message,
    confirmButtonText: t('toast.ok', 'OK'),
    customClass: { ...getSwalBaseOptions().customClass, icon: 'lifeos-swal-icon lifeos-swal-icon-danger' },
  });

/** Something the user has to do outside the app, such as allowing notifications. */
export const showWarningToast = (message, title = t('toast.warningTitle', 'Notifications are off')) =>
  showErrorToast(message, title, 'bell');

// True while a question dialog (not a note) is open.
export const isAlertOpen = () => Swal.isVisible() && !Swal.getPopup()?.classList.contains('swal2-toast');

// Cancels the open question, if there is one.
export const dismissAlert = () => {
  if (!isAlertOpen()) return false;
  Swal.close();
  return true;
};

/**
 * Asks before something that can't be undone. `item` names what it is about.
 * Resolves to true when confirmed. The safe answer has the focus.
 */
export const showConfirmDialog = async ({
  title = t('common.confirmDeleteTitle', 'Delete this?'),
  item = '',
  text = t('common.confirmDeleteDesc', "You can't undo this."),
  confirmButtonText = t('common.delete', 'Delete'),
  cancelButtonText = t('common.cancel', 'Cancel'),
  icon = 'trash',
  isDanger = true,
} = {}) => {
  const base = getSwalBaseOptions();
  const result = await showDialog('', {
    icon: 'question',
    iconHtml: ICONS[icon],
    title,
    html: '<span class="lifeos-swal-item"></span><span class="lifeos-swal-note"></span>',
    // Set as text: the item is something the user wrote.
    willOpen: (popup) => {
      const name = popup.querySelector('.lifeos-swal-item');
      if (item) name.textContent = item;
      else name.remove();
      popup.querySelector('.lifeos-swal-note').textContent = text;
    },
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText,
    reverseButtons: true,
    focusCancel: true,
    customClass: {
      ...base.customClass,
      icon: `lifeos-swal-icon ${isDanger ? 'lifeos-swal-icon-danger' : ''}`,
      confirmButton: isDanger ? 'lifeos-swal-confirm-btn lifeos-swal-danger-btn' : 'lifeos-swal-confirm-btn',
    },
  });

  return result.isConfirmed;
};

/**
 * Asks before deleting. `kind` is a key of `confirm.delete` in the dictionaries
 * ('habit', 'meal' …); `item` is the name of the one being deleted.
 */
export const confirmDelete = (kind, item = '') =>
  showConfirmDialog({ title: t(`confirm.delete.${kind}`, t('common.confirmDeleteTitle')), item });

/** Asks before closing a form that has unsaved changes. */
export const confirmDiscard = () =>
  showConfirmDialog({
    title: t('form.discardTitle', 'Discard your changes?'),
    text: t('form.discardText', "What you entered isn't saved yet."),
    confirmButtonText: t('form.discard', 'Discard'),
    cancelButtonText: t('form.keepEditing', 'Keep editing'),
    icon: 'pencil',
  });

// 'Journal entry' -> toast.items.journalEntry, in the user's language.
const itemLabel = (name) =>
  t(`toast.items.${name.toLowerCase().replace(/\s+(\w)/g, (_, c) => c.toUpperCase())}`, name);

const itemNote = (key, fallback, name) =>
  showSuccessToast(t(`toast.${key}`, fallback).replace('{item}', itemLabel(name)));

/** `itemName` is the English name of a thing listed under `toast.items`. */
export const notifyCreated = (itemName, message = '') =>
  message ? showSuccessToast(message) : itemNote('created', '{item} added', itemName);

export const notifyUpdated = (itemName) => itemNote('updated', '{item} updated', itemName);

export const notifyDeleted = (itemName) => itemNote('deleted', '{item} deleted', itemName);

/**
 * Says why a request failed, in words that help. `fallbackMessage` is for
 * failures that come with no explanation.
 */
export const notifyError = (error, fallbackMessage = '') => {
  const status = error?.response?.status;
  if (status === 401 || status === 403) return showLoginRequired();
  if (error?.isAxiosError && !error.response) {
    return showErrorToast(
      t('toast.offlineText', 'Check your connection and try again.'),
      t('toast.offlineTitle', "Couldn't reach Life OS"),
      'offline'
    );
  }
  if (status >= 500) return showErrorToast(t('toast.serverText', 'Something went wrong on our side. Try again in a moment.'));
  return showErrorToast(
    serverMessage(language(), error?.response?.data?.message) || fallbackMessage || t('toast.errorText', 'Something went wrong. Try again.')
  );
};

/** A guest changed something: it shows on the page but isn't kept. */
export const notifyGuestAction = () =>
  showNote({
    title: t('toast.guestTitle', 'Not saved'),
    text: t('toast.guestText', 'Sign in to keep what you add.'),
    icon: 'user',
    tone: 'indigo',
    action: { label: t('toast.signIn', 'Sign in'), run: goToSignIn },
  });

/** The action needs an account, or the session has ended. */
export const showLoginRequired = async () => {
  if (openDialogKey === 'login') return;
  const result = await showDialog('login', {
    icon: 'info',
    iconHtml: ICONS.user,
    titleText: t('toast.loginTitle', 'Sign in first'),
    text: t('toast.loginText', 'You need an account to do this. Without one, nothing you add is saved.'),
    showCancelButton: true,
    confirmButtonText: t('toast.signIn', 'Sign in'),
    cancelButtonText: t('toast.notNow', 'Not now'),
    reverseButtons: true,
    customClass: { ...getSwalBaseOptions().customClass, icon: 'lifeos-swal-icon' },
  });
  if (result.isConfirmed) goToSignIn();
};
