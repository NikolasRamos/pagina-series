import { useId, type InputHTMLAttributes } from 'react';

import { cn } from '../../lib/cn';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function TextField({ label, error, id, className, ...props }: TextFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = `${fieldId}-error`;

  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="block text-xs font-medium uppercase tracking-wide text-zinc-400">
        {label}
      </label>
      <input
        id={fieldId}
        aria-invalid={error !== undefined}
        aria-describedby={error !== undefined ? errorId : undefined}
        className={cn(
          'w-full rounded-xl border bg-surface-900/80 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600',
          'transition-colors focus:border-brand-500/70 focus:outline-none focus:ring-2 focus:ring-brand-500/20',
          error !== undefined ? 'border-rose-500/60' : 'border-white/10 hover:border-white/20',
          className,
        )}
        {...props}
      />
      {error !== undefined ? (
        <p id={errorId} className="text-xs text-rose-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}
