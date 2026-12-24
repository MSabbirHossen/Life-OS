import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useBackHandler } from '../hooks/useBackHandler';

export const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useBackHandler(isOpen, onClose);

  if (!isOpen) return null;

  const normalizedMaxWidth = maxWidth.startsWith('max-w-') ? maxWidth : `max-w-${maxWidth}`;

  // Rendered on <body>: inside the page it would sit under the header and tab bar.
  return createPortal(
    <div
      className="modal-overlay fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 md:p-6 bg-[#1D1A2E]/50 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        className={`bg-surface w-full ${normalizedMaxWidth} rounded-t-[28px] sm:rounded-[28px] shadow-[var(--shadow-modal)] relative max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 pb-[env(safe-area-inset-bottom)]`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Grab handle on phones */}
        <div className="sm:hidden flex justify-center pt-2.5" aria-hidden="true">
          <span className="w-10 h-1.5 rounded-full bg-[var(--color-border)]" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 sm:px-7 pt-3 sm:pt-6 pb-4 shrink-0">
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-primary leading-tight tracking-tight">{title}</h2>
            {subtitle && <p className="text-sm text-muted mt-1 line-clamp-2">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-subtle text-secondary hover:text-primary flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 pb-5 sm:pb-7 overscroll-contain">{children}</div>
      </div>
    </div>,
    document.body
  );
};

export default Modal;
