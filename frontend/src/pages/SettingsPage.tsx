import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Database,
  FlaskConical,
  KeyRound,
  Loader2,
  Moon,
  RefreshCw,
  Settings as SettingsIcon,
  XCircle,
} from 'lucide-react';
import type { HealthStatus } from '../types';
import { api } from '../services/api';
import { Toggle } from '../components/ui';

interface Props {
  dark: boolean;
  onToggleTheme: (dark: boolean) => void;
  fallbackMode: boolean;
  onToggleFallback: (demo: boolean) => void;
}

function StatusRow({
  icon,
  label,
  ok,
  okText,
  badText,
}: {
  icon: ReactNode;
  label: string;
  ok: boolean | null;
  okText: string;
  badText: string;
}) {
  return (
    <li className="glass-soft flex items-center gap-3 rounded-2xl px-4 py-3.5">
      <span className="text-sky-400" aria-hidden>
        {icon}
      </span>
      <span className="flex-1 text-sm font-semibold">{label}</span>
      {ok === null ? (
        <span className="muted inline-flex items-center gap-1.5 text-sm">
          <Loader2 size={15} className="animate-spin" aria-hidden /> Checking…
        </span>
      ) : ok ? (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-500">
          <CheckCircle2 size={16} aria-hidden /> {okText}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-500">
          <XCircle size={16} aria-hidden /> {badText}
        </span>
      )}
    </li>
  );
}

export function SettingsPage({ dark, onToggleTheme, fallbackMode, onToggleFallback }: Props) {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [checking, setChecking] = useState(true);

  const checkHealth = useCallback(async () => {
    setChecking(true);
    setHealthError(false);
    try {
      setHealth(await api.getHealth());
    } catch {
      setHealth(null);
      setHealthError(true);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  return (
    <div className="mx-auto max-w-3xl animate-fade-in px-4 py-10 sm:px-6">
      <header className="mb-8">
        <span className="chip !border-sky-500/40 !bg-sky-500/10 !text-sky-400">
          <SettingsIcon size={13} aria-hidden /> Preferences
        </span>
        <h1 className="mt-4 text-4xl font-black tracking-tight">Settings</h1>
        <p className="muted mt-2 leading-relaxed">
          Appearance, the offline fallback, and the live status of the VeritasAI backend.
        </p>
      </header>

      <div className="space-y-6">
        <section className="glass rounded-3xl p-6" aria-label="Appearance and offline fallback">
          <h2 className="mb-5 font-bold">Experience</h2>
          <div className="space-y-5">
            <div className="flex items-start gap-3">
              <Moon size={19} className="mt-0.5 shrink-0 text-sky-400" aria-hidden />
              <div className="flex-1">
                <Toggle
                  label="Dark mode"
                  description="Premium deep-navy theme. Turn off for the light theme."
                  checked={dark}
                  onChange={onToggleTheme}
                />
              </div>
            </div>
            <div className="border-t pt-5" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-start gap-3">
                <FlaskConical size={19} className="mt-0.5 shrink-0 text-violet-400" aria-hidden />
                <div className="flex-1">
                  <Toggle
                    label="Offline fallback (demo)"
                    description="Off by default: VeritasAI verifies real articles and claims live through the API. Turn this on only to preview the UI offline with clearly-labeled sample analyses — never presented as real verifications."
                    checked={fallbackMode}
                    onChange={onToggleFallback}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="glass rounded-3xl p-6" aria-label="API status">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-bold">
              <Activity size={18} className="text-sky-400" aria-hidden /> API status
            </h2>
            <button
              type="button"
              onClick={() => void checkHealth()}
              disabled={checking}
              className="btn-ghost !px-3.5 !py-2 !text-xs"
            >
              <RefreshCw size={14} className={checking ? 'animate-spin' : ''} aria-hidden />
              Recheck
            </button>
          </div>

          {healthError ? (
            <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400" role="alert">
              API unavailable — the backend at <code>/api</code> could not be reached. VeritasAI
              will fall back to clearly-labeled offline sample data until it is back.
            </p>
          ) : null}

          <ul className="mt-4 space-y-3">
            <StatusRow
              icon={<Activity size={18} />}
              label="Backend service"
              ok={checking ? null : !healthError}
              okText={health?.status ? `Online (${health.status})` : 'Online'}
              badText="Unreachable"
            />
            <StatusRow
              icon={<Cpu size={18} />}
              label="Gemini AI"
              ok={checking || healthError ? (checking ? null : false) : Boolean(health?.gemini_configured)}
              okText="Configured"
              badText="Not configured"
            />
            <StatusRow
              icon={<Database size={18} />}
              label="Database"
              ok={checking || healthError ? (checking ? null : false) : Boolean(health?.database_configured)}
              okText="Configured"
              badText="Not configured"
            />
            <StatusRow
              icon={<FlaskConical size={18} />}
              label="Backend live analysis"
              ok={
                checking || healthError
                  ? checking
                    ? null
                    : false
                  : Boolean(health?.gemini_configured) && !health?.demo_mode
              }
              okText="Live — Gemini analysis"
              badText={
                health?.demo_mode
                  ? 'Fallback — Gemini not configured'
                  : 'Waiting for GEMINI_API_KEY on the server'
              }
            />
          </ul>
        </section>

        <section className="glass rounded-3xl p-6" aria-label="Model and security">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <KeyRound size={18} className="text-sky-400" aria-hidden /> Model &amp; security
          </h2>
          <p className="muted text-sm leading-relaxed">
            VeritasAI&rsquo;s analysis is powered by Google Gemini, called from the FastAPI backend.
            The Gemini API key lives only on the server — it is never entered in, sent to, or
            stored by this web UI. If a site ever asks you to paste an API key into a page like
            this one, do not.
          </p>
          <p className="muted mt-3 text-sm leading-relaxed">
            Offline fallback history is stored locally in your browser. Real verification history is stored by
            the backend when it is connected.
          </p>
        </section>
      </div>
    </div>
  );
}
