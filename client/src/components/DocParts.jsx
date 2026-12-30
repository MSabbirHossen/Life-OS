import React from 'react';
import { ArrowUpRight } from 'lucide-react';

// Shared by the pop-ups that explain how a number is worked out.

/** One numbered step. */
export const DocStep = ({ n, title, text, children }) => (
  <li className="p-4 rounded-lg bg-subtle flex gap-3">
    <span className="w-7 h-7 shrink-0 rounded-full bg-accent text-[var(--color-on-accent)] text-sm font-bold flex items-center justify-center" aria-hidden="true">{n}</span>
    <div className="min-w-0 flex-1">
      <h3 className="text-base font-bold text-primary">{title}</h3>
      <p className="text-sm text-secondary mt-1">{text}</p>
      {children}
    </div>
  </li>
);

/** A link to where something comes from. */
export const DocSource = ({ url, title, text, by }) => (
  <li>
    <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 p-4 rounded-lg bg-subtle hover:bg-[var(--color-surface-active)] transition-colors">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-primary">{title}</span>
        <span className="block text-sm text-secondary mt-1">{text}</span>
        <bdi className="block text-[13px] text-muted mt-1.5">{by}</bdi>
      </span>
      <ArrowUpRight className="w-5 h-5 shrink-0 text-accent" aria-hidden="true" />
    </a>
  </li>
);
