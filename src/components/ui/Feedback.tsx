import { Loader2, Tv } from 'lucide-react';

export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return <Loader2 className={`${className} animate-spin`} aria-hidden />;
}

export function SplashScreen() {
  return (
    <div className="grid min-h-screen place-items-center bg-surface-950">
      <div className="flex flex-col items-center gap-5 animate-fade-in">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-600 shadow-glow">
          <Tv className="h-7 w-7 text-white" aria-hidden />
        </div>
        <div className="text-center">
          <p className="text-lg font-semibold tracking-tight text-zinc-100">SerieLog</p>
          <p className="mt-1 flex items-center justify-center gap-2 text-sm text-zinc-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            Cargando tu biblioteca…
          </p>
        </div>
      </div>
    </div>
  );
}
