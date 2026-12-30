import React, { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useBackHandler } from '../hooks/useBackHandler';
import { confirmDiscard, isAlertOpen } from '../utils/alerts';
import { Button } from './Button';

// Keep in step with the closing animations in theme.css.
const CLOSE_MS = 180;
// How far a sheet is pulled down before letting go closes it.
const PULL_TO_CLOSE = 110;

const SIZES = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-xl',
  lg: 'sm:max-w-3xl',
  full: 'modal-full',
};

const TONES = {
  teal: 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]',
  indigo: 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]',
  coral: 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]',
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex="0"]';

const isVisible = (el) => (el.checkVisibility ? el.checkVisibility() : el.getClientRects().length > 0);

const ModalContext = createContext({ busy: false, setBusy: () => {}, close: () => {} });

// Open modals, newest last. Only the newest one answers the keyboard.
const openModals = [];

const lockScroll = () => {
  const root = document.documentElement;
  root.style.setProperty('--scrollbar-width', `${window.innerWidth - root.clientWidth}px`);
  root.classList.add('modal-open');
};

const ModalView = ({ closing, onClose, title, subtitle, icon: Icon, tone = 'indigo', size = 'md', curved = false, header, children }) => {
  const { t } = useLanguage();
  const titleId = useId();
  const subtitleId = useId();
  const overlayRef = useRef(null);
  const panelRef = useRef(null);
  const changed = useRef(false);
  const asking = useRef(false);
  const pull = useRef(null);
  const [busy, setBusy] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Leaving by accident (backdrop, Escape, back, pulling down) must not lose
  // what was typed, nor interrupt a save.
  const leave = async () => {
    if (closing || busy || asking.current) return;
    if (changed.current) {
      asking.current = true;
      const discard = await confirmDiscard();
      asking.current = false;
      if (!discard) return;
    }
    onClose();
  };
  const leaveRef = useRef(leave);
  useEffect(() => {
    leaveRef.current = leave;
  });

  useBackHandler(!closing, leave);

  // Focus moves into the modal and returns to where it was.
  useEffect(() => {
    const panel = panelRef.current;
    const opener = document.activeElement;
    const entry = {};
    openModals.push(entry);
    if (openModals.length === 1) lockScroll();

    // Touch screens would cover the sheet with the keyboard right away.
    const field = window.matchMedia('(pointer: fine)').matches && panel.querySelector('[data-autofocus]');
    (field || panel).focus({ preventScroll: true });

    const onKeyDown = (e) => {
      if (openModals[openModals.length - 1] !== entry || e.defaultPrevented || isAlertOpen()) return;
      if (e.key === 'Escape') {
        leaveRef.current();
      } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        const form = document.activeElement?.closest?.('form');
        if (form && panel.contains(form)) {
          e.preventDefault();
          form.requestSubmit();
        }
      } else if (e.key === 'Tab') {
        const items = [...panel.querySelectorAll(FOCUSABLE)].filter(isVisible);
        if (!items.length) return;
        const at = document.activeElement;
        const edge = e.shiftKey ? items[0] : items[items.length - 1];
        if (at === edge || at === panel || !panel.contains(at)) {
          e.preventDefault();
          (e.shiftKey ? items[items.length - 1] : items[0]).focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      openModals.splice(openModals.indexOf(entry), 1);
      if (!openModals.length) document.documentElement.classList.remove('modal-open');
      const at = document.activeElement;
      if (!at || at === document.body || panel.contains(at)) opener?.focus?.({ preventScroll: true });
    };
  }, []);

  // The on-screen keyboard covers fixed elements, so the overlay follows the
  // part of the screen that is still visible.
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    const fit = () => {
      const { style } = overlayRef.current;
      const covered = view.scale === 1 && window.innerHeight - view.height > 80;
      style.top = covered ? `${view.offsetTop}px` : '';
      style.bottom = covered ? 'auto' : '';
      style.height = covered ? `${view.height}px` : '';
    };
    fit();
    view.addEventListener('resize', fit);
    view.addEventListener('scroll', fit);
    return () => {
      view.removeEventListener('resize', fit);
      view.removeEventListener('scroll', fit);
    };
  }, []);

  const onPullStart = (e) => {
    if (busy || e.target.closest('button') || window.matchMedia('(min-width: 640px)').matches) return;
    pull.current = { y: e.clientY, by: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    panelRef.current.style.transition = 'none';
  };
  const onPull = (e) => {
    if (!pull.current) return;
    pull.current.by = Math.max(0, e.clientY - pull.current.y);
    panelRef.current.style.transform = `translateY(${pull.current.by}px)`;
  };
  const onPullEnd = (e) => {
    if (!pull.current) return;
    const far = e.type === 'pointerup' && pull.current.by > PULL_TO_CLOSE;
    pull.current = null;
    panelRef.current.style.transition = '';
    // A clean sheet leaves from where the finger let go.
    if (!far || changed.current) panelRef.current.style.transform = '';
    if (far) leave();
  };

  const context = useMemo(() => ({ busy, setBusy, close: onClose }), [busy, onClose]);

  // Rendered on <body>: inside the page it would sit under the header and tab bar.
  return createPortal(
    <div
      ref={overlayRef}
      className="modal-overlay"
      data-closing={closing || undefined}
      onMouseDown={(e) => e.target === e.currentTarget && leave()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={header ? undefined : titleId}
        aria-label={header ? title : undefined}
        aria-describedby={subtitle ? subtitleId : undefined}
        tabIndex={-1}
        inert={closing}
        className={`modal-panel ${SIZES[size]} ${curved ? 'modal-curved' : ''}`}
        onInput={(e) => {
          if (!e.target.closest('[data-untracked]')) changed.current = true;
        }}
        onClick={(e) => {
          const choice = e.target.closest('[aria-pressed]');
          if (choice && !choice.closest('[data-untracked]')) changed.current = true;
        }}
      >
        {header || (
          <div
            className="modal-header"
            data-scrolled={scrolled || undefined}
            onPointerDown={onPullStart}
            onPointerMove={onPull}
            onPointerUp={onPullEnd}
            onPointerCancel={onPullEnd}
          >
            <span className="modal-grip" aria-hidden="true" />
            {Icon && (
              <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${TONES[tone]}`} aria-hidden="true">
                <Icon className="w-5 h-5" strokeWidth={2.2} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="text-xl font-extrabold text-primary leading-tight">{title}</h2>
              {subtitle && <p id={subtitleId} className="text-sm text-muted mt-0.5 line-clamp-2">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={leave}
              className="modal-close w-11 h-11 -me-1.5 rounded-full text-secondary hover:text-primary hover:bg-subtle flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label={t('common.close', 'Close')}
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="modal-body" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}>
          <ModalContext.Provider value={context}>{children}</ModalContext.Provider>
        </div>
      </div>
    </div>,
    document.body
  );
};

// A dialog on wide screens, a bottom sheet on phones. `icon` and `tone` carry
// the colour of the space it belongs to: teal (Deen, money), indigo (growth),
// coral (body). `header` takes the place of the usual title bar. `curved` gives
// it the look of the bottom bar: dark, with the close button in a dip on top.
export const Modal = ({ isOpen, ...props }) => {
  const [mounted, setMounted] = useState(isOpen);
  if (isOpen && !mounted) setMounted(true);

  // While it animates away the modal keeps showing what it last showed, because
  // the page has often reset its form already.
  const lastProps = useRef(props);
  useEffect(() => {
    if (isOpen) lastProps.current = props;
  });

  useEffect(() => {
    if (isOpen || !mounted) return undefined;
    const id = setTimeout(() => setMounted(false), CLOSE_MS);
    return () => clearTimeout(id);
  }, [isOpen, mounted]);

  if (!mounted && !isOpen) return null;
  return <ModalView {...(isOpen ? props : lastProps.current)} closing={!isOpen} />;
};

// A form inside a modal. While `onSubmit` runs, the footer shows progress and a
// second press does nothing.
export const ModalForm = ({ onSubmit, children, className = '', ...rest }) => {
  const { busy, setBusy } = useContext(ModalContext);
  const submitting = useRef(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      await onSubmit(e);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={`flex flex-col gap-5 ${className}`} {...rest}>
      {children}
    </form>
  );
};

// Cancel and the main action, always in view at the bottom of the modal.
// `start` sits on the other side: a delete button or a short summary.
export const ModalFooter = ({ submitLabel, submitIcon, submitVariant, onSubmit, disabled = false, loading = false, cancelLabel, onCancel, start }) => {
  const { t } = useLanguage();
  const { busy, close } = useContext(ModalContext);
  const working = busy || loading;

  return (
    <div className="modal-footer">
      {start && <div className="me-auto min-w-0">{start}</div>}
      <Button variant="ghost" size="lg" disabled={working} onClick={onCancel || close} className="modal-cancel">
        {cancelLabel || t('common.cancel', 'Cancel')}
      </Button>
      <Button
        type={onSubmit ? 'button' : 'submit'}
        variant={submitVariant}
        size="lg"
        icon={submitIcon}
        loading={working}
        disabled={disabled}
        onClick={onSubmit}
        className="modal-submit"
      >
        {submitLabel || t('common.save', 'Save')}
      </Button>
    </div>
  );
};

export default Modal;
