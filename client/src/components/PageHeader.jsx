import React from 'react';

export const PageHeader = ({ title, description, category, action, className = '' }) => {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8 ${className}`}>
      <div>
        {category && (
          <span className="text-sm font-semibold text-muted mb-1 block">
            {category}
          </span>
        )}
        <h1 className="text-[1.75rem] sm:text-[2.25rem] leading-[1.1] font-extrabold text-primary tracking-tight text-wrap-balance">{title}</h1>
        {description && <p className="text-sm sm:text-base text-muted mt-1.5 max-w-2xl">{description}</p>}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2 flex-wrap w-full sm:w-auto">{action}</div>}
    </div>
  );
};

export default PageHeader;
