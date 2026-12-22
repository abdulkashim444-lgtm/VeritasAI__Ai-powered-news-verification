import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Lock, Mail, ShieldCheck, X } from 'lucide-react';

/**
 * Sign-in modal structure. Auth is not wired to a backend yet, so the form
 * explains that instead of pretending to log anyone in. The Google button
 * stays disabled until OAuth is configured server-side.
 */
export function SignInModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setNotice(
      'Accounts are not enabled in this build yet — no credentials were sent anywhere. You can keep verifying as a guest; your verification history is stored locally in your browser.',
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-title"
      onClick={onClose}
    >
      <div
        className="glass w-full max-w-md animate-fade-up rounded-3xl p-7"
        style={{ background: 'var(--surface-solid)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white">
              <ShieldCheck size={22} aria-hidden />
            </span>
            <div>
              <h2 id="signin-title" className="text-xl font-extrabold">
                Welcome back
              </h2>
              <p className="muted text-sm">Sign in to VeritasAI</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close sign in" className="btn-ghost !rounded-lg !px-2 !py-2">
            <X size={18} aria-hidden />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="signin-email" className="mb-1.5 block text-sm font-semibold">
              Email
            </label>
            <div className="relative">
              <Mail size={16} className="muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden />
              <input
                id="signin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-field !pl-10"
              />
            </div>
          </div>
          <div>
            <label htmlFor="signin-password" className="mb-1.5 block text-sm font-semibold">
              Password
            </label>
            <div className="relative">
              <Lock size={16} className="muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden />
              <input
                id="signin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field !pl-10"
              />
            </div>
          </div>

          {notice ? (
            <p role="status" className="rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-3 text-sm text-sky-400">
              {notice}
            </p>
          ) : null}

          <button type="submit" className="btn-primary w-full">
            Sign in
          </button>
        </form>

        <div className="my-5 flex items-center gap-3" aria-hidden>
          <span className="h-px flex-1" style={{ background: 'var(--border)' }} />
          <span className="muted text-xs font-semibold uppercase tracking-widest">or</span>
          <span className="h-px flex-1" style={{ background: 'var(--border)' }} />
        </div>

        <button type="button" disabled className="btn-ghost w-full" aria-describedby="google-note">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-black text-slate-700" aria-hidden>
            G
          </span>
          Continue with Google
        </button>
        <p id="google-note" className="muted mt-2 text-center text-xs">
          Google sign-in is disabled until OAuth is configured on the server.
        </p>
      </div>
    </div>
  );
}
