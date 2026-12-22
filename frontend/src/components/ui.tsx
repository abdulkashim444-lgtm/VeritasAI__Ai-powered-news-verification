import type { ReactNode } from 'react';
import { AlertTriangle, FlaskConical, Inbox } from 'lucide-react';

export function SectionHeading({
  eyebrow,
  title,
  sub,
}: {
  eyebrow: string;
  title: string;
  sub?: string;
}) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-sky-400">{eyebrow}</p>
      <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h2>
      {sub ? <p className="muted mt-3 text-base leading-relaxed">{sub}</p> : null}
    </div>
  );
}

export function DemoBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-violet-400/50 bg-violet-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-violet-400 ${className}`}
    >
      <FlaskConical size={13} aria-hidden /> Demo Analysis
    </span>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400"
    >
      <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden />
      <p>{message}</p>
    </div>
  );
}

export function NoticeBanner({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-3 text-sm text-sky-400">
      <FlaskConical size={18} className="mt-0.5 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ title, sub, action }: { title: string; sub: string; action?: ReactNode }) {
  return (
    <div className="glass flex flex-col items-center rounded-3xl px-6 py-16 text-center">
      <div className="glass-soft mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
        <Inbox size={26} className="text-sky-400" aria-hidden />
      </div>
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="muted mt-2 max-w-sm text-sm leading-relaxed">{sub}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  accent = '#38bdf8',
}: {
  label: string;
  value: string;
  sub?: string;
  icon: ReactNode;
  accent?: string;
}) {
  return (
    <div className="glass rounded-2xl p-5 transition hover:-translate-y-0.5">
      <div
        className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl"
        style={{ background: `${accent}22`, color: accent }}
        aria-hidden
      >
        {icon}
      </div>
      <p className="text-2xl font-extrabold tracking-tight">{value}</p>
      <p className="muted mt-1 text-sm font-medium">{label}</p>
      {sub ? <p className="muted mt-0.5 text-xs">{sub}</p> : null}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 text-left"
    >
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {description ? <span className="muted mt-0.5 block text-xs leading-relaxed">{description}</span> : null}
      </span>
      <span
        aria-hidden
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-sky-500' : 'bg-slate-500/40'}`}
      >
        <span
          className="absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all"
          style={{ left: checked ? '24px' : '4px' }}
        />
      </span>
    </button>
  );
}
