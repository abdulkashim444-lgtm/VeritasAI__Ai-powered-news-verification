import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Gauge,
  Loader2,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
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

const CHART_COLORS = ['#22c55e', '#ef4444', '#f59e0b', '#f97316', '#94a3b8', '#38bdf8', '#a78bfa'];
const tooltipStyle = {
  background: 'rgba(8,17,38,0.95)',
  border: '1px solid rgba(148,197,255,0.25)',
  borderRadius: 12,
  color: '#eef4ff',
  fontSize: 13,
};

function ChartCard({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children: ReactNode;
}) {
  return (
    <section className="glass rounded-3xl p-5 sm:p-6" aria-label={title}>
      <h2 className="font-bold">{title}</h2>
      <p className="muted mb-4 mt-0.5 text-sm">{sub}</p>
      <div className="h-64 w-full">{children}</div>
    </section>
  );
}

export function Intelligence({ fallbackMode }: { fallbackMode: boolean }) {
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
          <span className="chip !border-sky-500/40 !bg-sky-500/10 !text-sky-400">
            <BarChart3 size={13} aria-hidden /> Misinformation intelligence
          </span>
          <h1 className="mt-4 text-4xl font-black tracking-tight">Intelligence dashboard</h1>
          <p className="muted mt-2 max-w-xl leading-relaxed">
            Patterns across verifications: verdict mix, credibility trends, risk categories, and
            the signals that keep showing up.
          </p>
        </div>
        {usingDemo && !loading ? <DemoBadge /> : null}
      </header>

      {usingDemo && !loading ? (
        <div className="mb-6">
          <NoticeBanner>
            {fallbackMode
              ? 'Offline fallback is on — these charts use sample data, not live statistics.'
              : 'API unavailable — these charts use offline fallback sample data, not live statistics.'}
          </NoticeBanner>
        </div>
      ) : null}

      {loading || !stats ? (
        <div className="glass flex items-center justify-center gap-3 rounded-3xl px-6 py-20" role="status">
          <Loader2 size={20} className="animate-spin text-sky-400" aria-hidden />
          <span className="muted text-sm font-medium">Loading intelligence…</span>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total verifications"
              value={stats.total.toLocaleString()}
              icon={<BarChart3 size={20} />}
              accent="#38bdf8"
            />
            <StatCard
              label="Verified true"
              value={stats.true_count.toLocaleString()}
              sub={`${stats.total ? Math.round((stats.true_count / stats.total) * 100) : 0}% of all checks`}
              icon={<CheckCircle2 size={20} />}
              accent="#22c55e"
            />
            <StatCard
              label="False / misleading"
              value={(stats.false_count + stats.misleading_count).toLocaleString()}
              sub={`${stats.false_count.toLocaleString()} false · ${stats.misleading_count.toLocaleString()} misleading`}
              icon={<XCircle size={20} />}
              accent="#ef4444"
            />
            <StatCard
              label="Average credibility"
              value={`${pct(stats.average_credibility)}/100`}
              sub={`${stats.high_risk_count.toLocaleString()} high-risk items flagged`}
              icon={<Gauge size={20} />}
              accent="#f59e0b"
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <ChartCard title="Verdict distribution" sub="Share of verifications by verdict.">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.verdict_distribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={92}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {stats.verdict_distribution.map((entry, i) => (
                      <Cell
                        key={entry.name}
                        fill={verdictMeta(entry.name).hex ?? CHART_COLORS[i % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Credibility trend" sub="Average credibility score over time.">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.credibility_trend} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#93a7c4' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#93a7c4' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Avg credibility"
                    stroke="#38bdf8"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#38bdf8' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Risk categories" sub="Where misleading content concentrates.">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.risk_categories} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#93a7c4' }} axisLine={false} tickLine={false} interval={0} angle={-18} textAnchor="end" height={52} />
                  <YAxis tick={{ fontSize: 12, fill: '#93a7c4' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(56,189,248,0.08)' }} />
                  <Bar dataKey="value" name="Items" radius={[8, 8, 0, 0]}>
                    {stats.risk_categories.map((entry, i) => (
                      <Cell key={entry.name} fill={CHART_COLORS[(i + 1) % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Source reliability" sub="Average estimated reliability by source type.">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.source_reliability}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 24, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12, fill: '#93a7c4' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: '#93a7c4' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(56,189,248,0.08)' }} />
                  <Bar dataKey="value" name="Reliability %" radius={[0, 8, 8, 0]} fill="#2563eb" />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <section className="glass mt-6 rounded-3xl p-5 sm:p-6" aria-label="Misinformation signals">
            <h2 className="flex items-center gap-2 font-bold">
              <ShieldAlert size={19} className="text-amber-500" aria-hidden /> Misinformation signals
            </h2>
            <p className="muted mb-5 mt-1 flex items-start gap-2 text-sm leading-relaxed">
              <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-500" aria-hidden />
              These are recurring patterns associated with misleading content. Signals are reasons
              to investigate — they are not proof that any individual post is false.
            </p>
            <ul className="space-y-3">
              {stats.signals.map((signal) => {
                const max = Math.max(...stats.signals.map((s) => s.count), 1);
                return (
                  <li key={signal.name}>
                    <div className="mb-1.5 flex items-center justify-between gap-4 text-sm">
                      <span className="font-medium">{signal.name}</span>
                      <span className="muted shrink-0 font-semibold">{signal.count.toLocaleString()}</span>
                    </div>
                    <div className="bar-track" aria-hidden>
                      <div
                        className="bar-fill"
                        style={{
                          width: `${Math.round((signal.count / max) * 100)}%`,
                          background: 'linear-gradient(90deg,#f59e0b,#ef4444)',
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
