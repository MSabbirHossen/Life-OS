import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';
import { getTranslation } from '../i18n';

// These helpers run outside React, so they read the language from <html lang>.
const t = (key, fallback) => getTranslation(document.documentElement.lang || 'en', key, fallback);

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
  };
};

/**
 * Quick Toast Helpers for CUED Operations (Auto-dismisses smoothly after 3s or on click)
 */
export const showSuccessToast = (message = 'Operation completed successfully', title = '') => {
  const theme = getThemeColors();
  return Swal.fire({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    background: theme.background,
    color: theme.color,
    icon: 'success',
    title: title || message,
    text: title ? message : undefined,
    customClass: {
      popup: 'lifeos-swal-toast lifeos-swal-toast-success',
      title: 'lifeos-swal-toast-title',
      htmlContainer: 'lifeos-swal-toast-text',
    },
    didOpen: (toast) => {
      toast.style.cursor = 'pointer';
      toast.onclick = () => Swal.close();
    },
  });
};

export const showErrorToast = (message = 'Something went wrong', title = '') => {
  const theme = getThemeColors();
  return Swal.fire({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 4000,
    timerProgressBar: true,
    background: theme.background,
    color: theme.color,
    icon: 'error',
    title: title || message,
    text: title ? message : undefined,
    customClass: {
      popup: 'lifeos-swal-toast lifeos-swal-toast-error',
      title: 'lifeos-swal-toast-title',
      htmlContainer: 'lifeos-swal-toast-text',
    },
    didOpen: (toast) => {
      toast.style.cursor = 'pointer';
      toast.onclick = () => Swal.close();
    },
  });
};

export const showInfoToast = (message, title = '') => {
  const theme = getThemeColors();
  return Swal.fire({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    background: theme.background,
    color: theme.color,
    icon: 'info',
    title: title || message,
    text: title ? message : undefined,
    customClass: {
      popup: 'lifeos-swal-toast lifeos-swal-toast-info',
      title: 'lifeos-swal-toast-title',
      htmlContainer: 'lifeos-swal-toast-text',
    },
    didOpen: (toast) => {
      toast.style.cursor = 'pointer';
      toast.onclick = () => Swal.close();
    },
  });
};

export const showWarningToast = (message, title = '') => {
  const theme = getThemeColors();
  return Swal.fire({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3500,
    timerProgressBar: true,
    background: theme.background,
    color: theme.color,
    icon: 'warning',
    title: title || message,
    text: title ? message : undefined,
    customClass: {
      popup: 'lifeos-swal-toast lifeos-swal-toast-warning',
      title: 'lifeos-swal-toast-title',
      htmlContainer: 'lifeos-swal-toast-text',
    },
    didOpen: (toast) => {
      toast.style.cursor = 'pointer';
      toast.onclick = () => Swal.close();
    },
  });
};

/**
 * Full SweetAlert Dialog Helpers
 */
export const showSuccessAlert = (title, text, customOptions = {}) => {
  return Swal.fire({
    ...getSwalBaseOptions(),
    icon: 'success',
    title,
    text,
    confirmButtonText: 'OK',
    timer: customOptions.autoClose ? 2500 : undefined,
    timerProgressBar: !!customOptions.autoClose,
    ...customOptions,
  });
};

export const showErrorAlert = (title = 'Error', text = 'Operation failed. Please try again.', customOptions = {}) => {
  return Swal.fire({
    ...getSwalBaseOptions(),
    icon: 'error',
    title,
    text,
    confirmButtonText: 'Dismiss',
    ...customOptions,
  });
};

export const showInfoAlert = (title, text, customOptions = {}) => {
  return Swal.fire({
    ...getSwalBaseOptions(),
    icon: 'info',
    title,
    text,
    confirmButtonText: 'OK',
    ...customOptions,
  });
};

// True while a question dialog (not a toast) is open.
export const isAlertOpen = () => Swal.isVisible() && !Swal.getPopup()?.classList.contains('swal2-toast');

// Cancels the open question, if there is one.
export const dismissAlert = () => {
  if (!isAlertOpen()) return false;
  Swal.close();
  return true;
};

const svg = (paths) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICONS = {
  trash: svg('<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>'),
  pencil: svg('<path d="M21.2 6.8a1 1 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8L2 21.4a.5.5 0 0 0 .6.6l4.4-1.3a2 2 0 0 0 .8-.5z"/><path d="m15 5 4 4"/>'),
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
  const result = await Swal.fire({
    ...base,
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
    // Modal keeps the page still and in place by itself.
    scrollbarPadding: false,
    heightAuto: false,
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

/**
 * High-level CUED notifications
 */
export const notifyCreated = (itemName = 'Record', message = '') => {
  return showSuccessToast(message || `${itemName} added`);
};

export const notifyUpdated = (itemName = 'Record', message = '') => {
  return showSuccessToast(message || `${itemName} updated`);
};

export const notifyDeleted = (itemName = 'Record', message = '') => {
  return showSuccessToast(message || `${itemName} deleted`);
};

export const notifyError = (error, fallbackMessage = 'Something went wrong.') => {
  const message =
    error?.response?.data?.message ||
    error?.message ||
    fallbackMessage;
  return showErrorToast(message);
};

/**
 * Guest/Unauthenticated Input Interceptor Alerts
 */
export const notifyGuestAction = (itemName = 'Item', action = 'updated') => {
  return showInfoToast(
    `${itemName} ${action}. Sign in to keep it.`,
    'Not saved'
  );
};

export const showLoginRequiredAlert = (actionName = 'save your data') => {
  const theme = getThemeColors();
  return Swal.fire({
    ...getSwalBaseOptions(),
    icon: 'info',
    title: 'Sign in first',
    html: `
      <div style="text-align: center; margin-top: 6px;">
        <p style="margin-bottom: 10px; font-size: 14px; opacity: 0.95; line-height: 1.5;">
          You need to be signed in to <strong>${actionName}</strong>.
        </p>
        <p style="font-size: 12px; color: ${theme.mutedColor}; line-height: 1.4;">
          Without an account, nothing you add is saved.
        </p>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: 'Sign in',
    cancelButtonText: 'Not now',
    focusConfirm: true,
  }).then((result) => {
    if (result.isConfirmed) {
      window.location.href = '/login';
      return true;
    }
    return false;
  });
};

export const showLoginRequiredToast = (actionName = 'save data') => {
  return showWarningToast(
    `Sign in required to ${actionName}. Data is only kept in preview.`,
    'Sign In to Store'
  );
};


export const ensureAuthenticated = (user, actionName = 'save data') => {
  if (!user) {
    showLoginRequiredAlert(actionName);
    return false;
  }
  return true;
};

export default {
  Swal,
  showSuccessToast,
  showErrorToast,
  showInfoToast,
  showWarningToast,
  showSuccessAlert,
  showErrorAlert,
  showInfoAlert,
  showConfirmDialog,
  confirmDelete,
  notifyCreated,
  notifyUpdated,
  notifyDeleted,
  notifyError,
  showLoginRequiredAlert,
  showLoginRequiredToast,
  ensureAuthenticated,
};

