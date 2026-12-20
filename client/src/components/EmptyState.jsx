import React from 'react';
import { Button } from './Button';
import { Plus } from 'lucide-react';

export const EmptyState = ({
  icon: Icon,
  title = 'No entries yet',
  description = 'Get started by creating your first entry.',
  actionText,
  onAction,
  actionIcon: ActionIcon = Plus,
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center px-6 py-10 text-center bg-surface card-shadow rounded-[28px] ${className}`}>
      {Icon && (
        <div className="w-14 h-14 rounded-2xl bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)] flex items-center justify-center mb-4 shrink-0">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h4 className="font-heading text-lg font-bold text-primary">{title}</h4>
      <p className="text-sm text-muted mt-1.5 max-w-sm">{description}</p>
      {actionText && onAction && (
        <div className="mt-5">
          <Button variant="primary" size="md" icon={ActionIcon} onClick={onAction}>
            {actionText}
          </Button>
        </div>
      )}
    </div>
  );
};

export default EmptyState;
