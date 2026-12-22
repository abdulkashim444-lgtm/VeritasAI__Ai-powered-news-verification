import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  Gauge,
  Loader2,
  Lock,
  ShieldAlert,
  Users,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { IntelligenceStats } from '../types';
import { api } from '../services/api';
import { DEMO_STATS } from '../data/demo';
import { pct, verdictMeta } from '../utils/format';
import { DemoBadge, NoticeBanner, StatCard } from '../components/ui';

const tooltipStyle = {
  background: 'rgba(8,17,38,0.95)',
  border: '1px solid rgba(148,197,255,0.25)',
  borderRadius: 12,
  color: '#eef4ff',
  fontSize: 13,
};

/**
 * Admin analytics. This is a protected-route structure: in production it must
 * sit behind authenticated, role-checked access on the server. Metrics the
 * stats endpoint does not expose are shown as “—”, never invented.
 */
export function Admin({ fallbackMode }: { fallbackMode: boolean }) {
  const [stats, setStats] = useState<IntelligenceStats | null>(null);
  const [usingDemo, setUsingDemo] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      if (fallbackMode) {
        if (!cancelled) {
          setStats(DEMO_STATS);
          setUsingDemo(true);
          setLoading(false);
        }
        return;
      }
      try {
        const data = await api.getStats();
        if (!cancelled) {
          setStats(data);
          setUsingDemo(false);
        }
      } catch {
        if (!cancelled) {
          setStats(DEMO_STATS);
          setUsingDemo(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fallbackMode]);

  return (
    <div className="mx-auto max-w-7xl animate-fade-in px-4 py-10 sm:px-6">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="chip !border-amber-500/40 !bg-amber-500/10 !text-amber-500">
            <Lock size={13} aria-hidden /> Admin · protected route
          </span>
          <h1 className="mt-4 text-4xl font-black tracking-tight">Admin analytics</h1>
          <p className="muted mt-2 max-w-xl leading-relaxed">
            Platform usage and verification quality at a glance. This view is structured as a
            protected route and must be gated behind authenticated admin access in production.
          </p>
        </div>
        {usingDemo && !loading ? <DemoBadge /> : null}
      </header>

      {usingDemo && !loading ? (
        <div className="mb-6">
          <NoticeBanner>
            {fallbackMode
              ? 'Offline fallback is on — admin metrics below are sample data, not live platform numbers.'
              : 'API unavailable — admin metrics below are offline fallback sample data, not live platform numbers.'}
          </NoticeBanner>
        </div>
      ) : null}

      {loading || !stats ? (
        <div className="glass flex items-center justify-center gap-3 rounded-3xl px-6 py-20" role="status">
          <Loader2 size={20} className="animate-spin text-sky-400" aria-hidden />
          <span className="muted text-sm font-medium">Loading analytics…</span>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Total users"
              value={usingDemo ? '8,412' : '—'}
              sub={usingDemo ? 'Sample figure' : 'Not exposed by stats API'}
              icon={<Users size={20} />}
              accent="#38bdf8"
            />
            <StatCard
              label="Verifications"
              value={stats.total.toLocaleString()}
              sub={usingDemo ? 'Sample data' : 'From stats endpoint'}
              icon={<BarChart3 size={20} />}
              accent="#22c55e"
            />
            <StatCard
              label="API usage"
              value={usingDemo ? '19,306' : '—'}
              sub={usingDemo ? 'Requests (sample)' : 'Not exposed by stats API'}
              icon={<Zap size={20} />}
              accent="#a78bfa"
            />
            <StatCard
              label="Avg processing time"
              value={usingDemo ? '4.2s' : '—'}
              sub={usingDemo ? 'Sample figure' : 'Not exposed by stats API'}
              icon={<Clock size={20} />}
              accent="#f59e0b"
            />
            <StatCard
              label="Avg credibility"
              value={`${pct(stats.average_credibility)}/100`}
              sub={`${stats.high_risk_count.toLocaleString()} high-risk items`}
              icon={<Gauge size={20} />}
              accent="#06b6d4"
            />
            <StatCard
              label="Error rate"
              value={usingDemo ? '0.8%' : '—'}
              sub={usingDemo ? 'Sample figure' : 'Not exposed by stats API'}
              icon={<AlertTriangle size={20} />}
              accent="#ef4444"
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="glass rounded-3xl p-5 sm:p-6" aria-label="Verdict distribution">
              <h2 className="font-bold">Verdict distribution</h2>
              <p className="muted mb-4 mt-0.5 text-sm">Verifications by outcome.</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.verdict_distribution} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#93a7c4' }}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                      angle={-16}
                      textAnchor="end"
                      height={48}
                    />
                    <YAxis tick={{ fontSize: 12, fill: '#93a7c4' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(56,189,248,0.08)' }} />
                    <Bar dataKey="value" name="Verifications" radius={[8, 8, 0, 0]}>
                      {stats.verdict_distribution.map((entry) => (
                        <Cell key={entry.name} fill={verdictMeta(entry.name).hex} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="glass rounded-3xl p-5 sm:p-6" aria-label="Operational notes">
              <h2 className="flex items-center gap-2 font-bold">
                <Activity size={18} className="text-sky-400" aria-hidden /> Operations
              </h2>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed">
                <li className="glass-soft flex gap-3 rounded-2xl px-4 py-3">
                  <Lock size={16} className="mt-0.5 shrink-0 text-amber-500" aria-hidden />
                  <span>
                    <strong>Access control:</strong>{' '}
                    <span className="muted">
                      this route must require an authenticated admin role on the server before
                      launch; the UI alone is not protection.
                    </span>
                  </span>
                </li>
                <li className="glass-soft flex gap-3 rounded-2xl px-4 py-3">
                  <ShieldAlert size={16} className="mt-0.5 shrink-0 text-red-500" aria-hidden />
                  <span>
                    <strong>High-risk queue:</strong>{' '}
                    <span className="muted">
                      {stats.high_risk_count.toLocaleString()} items flagged high-risk
                      {usingDemo ? ' (sample data)' : ''} — review false/misleading spikes for
                      coordinated campaigns.
                    </span>
                  </span>
                </li>
                <li className="glass-soft flex gap-3 rounded-2xl px-4 py-3">
                  <Gauge size={16} className="mt-0.5 shrink-0 text-sky-400" aria-hidden />
                  <span>
                    <strong>Quality:</strong>{' '}
                    <span className="muted">
                      average credibility is {pct(stats.average_credibility)}/100 across{' '}
                      {stats.total.toLocaleString()} verifications; unverified outcomes (
                      {stats.unverified_count.toLocaleString()}) indicate evidence-coverage gaps.
                    </span>
                  </span>
                </li>
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
