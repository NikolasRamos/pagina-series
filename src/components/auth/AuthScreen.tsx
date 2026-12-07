import {
  CheckCircle2,
  Clapperboard,
  FolderHeart,
  Loader2,
  LogIn,
  ShieldCheck,
  Sparkles,
  Tv,
  UserPlus,
} from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';

import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/cn';
import { hasErrors, validateLogin, validateRegister, type FieldErrors } from '../../lib/validation';
import { AuthError } from '../../services/auth';
import { TextField } from '../ui/TextField';

type AuthMode = 'login' | 'register';

function describeAuthError(error: unknown): string {
  if (error instanceof AuthError) {
    switch (error.code) {
      case 'INVALID_CREDENTIALS':
        return 'Email o contraseña incorrectos.';
      case 'EMAIL_TAKEN':
        return 'Ya existe una cuenta con ese email.';
      case 'USERNAME_TAKEN':
        return 'Ese nombre de usuario ya está en uso.';
      case 'WEAK_PASSWORD':
        return error.message;
      case 'UNKNOWN':
        return 'No pudimos completar la operación.';
    }
  }

  return 'No pudimos completar la operación. Intentá de nuevo.';
}

function ServerError({ message }: { message: string | null }) {
  if (message === null) {
    return null;
  }

  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200 animate-fade-in"
    >
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  );
}

function SubmitButton({ submitting, children }: { submitting: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={submitting}
      className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

function LoginForm() {
  const { login } = useAuth();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateLogin(values);
    setErrors(nextErrors);
    setServerError(null);

    if (hasErrors(nextErrors)) {
      return;
    }

    setSubmitting(true);

    try {
      await login(values);
    } catch (error) {
      setServerError(describeAuthError(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Iniciar sesión</h1>
        <p className="mt-1 text-sm text-zinc-400">Entrá para ver tus series, animes y progreso.</p>
      </div>

      <ServerError message={serverError} />

      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="vos@ejemplo.com"
        value={values.email}
        error={errors.email}
        onChange={(event) => setValues((current) => ({ ...current, email: event.target.value }))}
      />

      <TextField
        label="Contraseña"
        type="password"
        autoComplete="current-password"
        placeholder="••••••••"
        value={values.password}
        error={errors.password}
        onChange={(event) => setValues((current) => ({ ...current, password: event.target.value }))}
      />

      <SubmitButton submitting={submitting}>Ingresar</SubmitButton>

      <p className="text-center text-xs text-zinc-500">
        ¿Todavía no tenés cuenta? Usá la pestaña <span className="text-zinc-300">Crear cuenta</span>.
      </p>
    </form>
  );
}

function RegisterForm() {
  const { register } = useAuth();
  const [values, setValues] = useState({
    email: '',
    username: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateRegister(values);
    setErrors(nextErrors);
    setServerError(null);

    if (hasErrors(nextErrors)) {
      return;
    }

    setSubmitting(true);

    try {
      await register({
        email: values.email,
        username: values.username,
        password: values.password,
      });
    } catch (error) {
      setServerError(describeAuthError(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Creá tu cuenta</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Tus carpetas y tu progreso quedan separados de los demás usuarios.
        </p>
      </div>

      <ServerError message={serverError} />

      <TextField
        label="Nombre de usuario"
        type="text"
        autoComplete="username"
        placeholder="nikolas"
        value={values.username}
        error={errors.username}
        onChange={(event) => setValues((current) => ({ ...current, username: event.target.value }))}
      />

      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="vos@ejemplo.com"
        value={values.email}
        error={errors.email}
        onChange={(event) => setValues((current) => ({ ...current, email: event.target.value }))}
      />

      <TextField
        label="Contraseña"
        type="password"
        autoComplete="new-password"
        placeholder="Mínimo 8 caracteres"
        value={values.password}
        error={errors.password}
        onChange={(event) => setValues((current) => ({ ...current, password: event.target.value }))}
      />

      <TextField
        label="Confirmar contraseña"
        type="password"
        autoComplete="new-password"
        placeholder="Repetí la contraseña"
        value={values.confirmPassword}
        error={errors.confirmPassword}
        onChange={(event) =>
          setValues((current) => ({ ...current, confirmPassword: event.target.value }))
        }
      />

      <SubmitButton submitting={submitting}>Registrarme</SubmitButton>
    </form>
  );
}

const FEATURES = [
  { icon: FolderHeart, text: 'Carpetas propias: “Animes 2026”, “Para ver juntos”, “Terminadas”.' },
  { icon: CheckCircle2, text: 'Checklist por capítulo, temporada y serie completa.' },
  { icon: Sparkles, text: 'Buscador unificado de TMDB y AniList.' },
] as const;

export function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>('login');

  return (
    <div className="relative min-h-screen overflow-hidden bg-surface-950">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-40 top-[-10%] h-[32rem] w-[32rem] rounded-full bg-brand-600/20 blur-[120px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 bottom-[-20%] h-[28rem] w-[28rem] rounded-full bg-indigo-500/10 blur-[120px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(139,92,246,0.08),transparent_55%)]"
      />

      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <section className="animate-fade-up">
          <div className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 text-sm text-zinc-300">
            <Tv className="h-4 w-4 text-brand-400" aria-hidden />
            Tu tracker personal
          </div>

          <h2 className="mt-6 max-w-xl text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
            El cuaderno de series y animes,{' '}
            <span className="bg-gradient-to-r from-brand-300 to-indigo-300 bg-clip-text text-transparent">
              pero mejor
            </span>
            .
          </h2>

          <p className="mt-4 max-w-lg text-base leading-relaxed text-zinc-400">
            Dejá la lista en papel. Guardá títulos, organizalos en carpetas y tildá cada capítulo
            que ves. Cada cuenta ve únicamente lo suyo.
          </p>

          <ul className="mt-8 space-y-3">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-zinc-300">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04]">
                  <Icon className="h-4 w-4 text-brand-300" aria-hidden />
                </span>
                <span className="pt-1.5">{text}</span>
              </li>
            ))}
          </ul>

          <div className="mt-10 flex items-center gap-2 text-xs text-zinc-600">
            <Clapperboard className="h-4 w-4" aria-hidden />
            Los datos se guardan en este dispositivo, separados por usuario.
          </div>
        </section>

        <section className="w-full max-w-md animate-fade-up justify-self-center lg:justify-self-end">
          <div className="surface-panel p-6 shadow-glow sm:p-8">
            <div
              role="tablist"
              aria-label="Acceso"
              className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-surface-900/70 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => setMode('login')}
                className={cn(
                  'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition',
                  mode === 'login'
                    ? 'bg-brand-600 text-white shadow'
                    : 'text-zinc-400 hover:text-zinc-200',
                )}
              >
                <LogIn className="h-4 w-4" aria-hidden />
                Iniciar sesión
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => setMode('register')}
                className={cn(
                  'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition',
                  mode === 'register'
                    ? 'bg-brand-600 text-white shadow'
                    : 'text-zinc-400 hover:text-zinc-200',
                )}
              >
                <UserPlus className="h-4 w-4" aria-hidden />
                Crear cuenta
              </button>
            </div>

            {mode === 'login' ? <LoginForm /> : <RegisterForm />}
          </div>
        </section>
      </div>
    </div>
  );
}
