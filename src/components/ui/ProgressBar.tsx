import { cn } from '../../lib/cn';

interface ProgressBarProps {
  watched: number;
  total: number;
  className?: string;
  size?: 'sm' | 'md';
}

export function ProgressBar({ watched, total, className, size = 'sm' }: ProgressBarProps) {
  const percentage = total > 0 ? Math.round((watched / total) * 100) : 0;

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percentage}
      aria-label={`${watched} de ${total} capítulos`}
      className={cn(
        'w-full overflow-hidden rounded-full bg-overlay/10',
        size === 'sm' ? 'h-1.5' : 'h-2.5',
        className,
      )}
    >
      <div
        className={cn(
          'h-full rounded-full bg-gradient-to-r from-brand-500 to-indigo-400 transition-[width] duration-500 ease-out',
          percentage === 100 && 'from-emerald-500 to-emerald-400',
        )}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}
