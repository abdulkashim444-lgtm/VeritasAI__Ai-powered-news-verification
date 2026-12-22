import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, History as HistoryIcon, Loader2, Search, Trash2 } from 'lucide-react';
import type { HistoryItem, VerificationResult, Verdict } from '../types';
import { api, loadDemoHistory, saveDemoHistory } from '../services/api';
import { DEMO_RESULTS } from '../data/demo';
import { ALL_VERDICTS, formatDate, pct, verdictMeta } from '../utils/format';
import { VerdictBadge } from '../components/VerdictBadge';
import { ResultView } from '../components/ResultView';
import { EmptyState, ErrorBanner, NoticeBanner } from '../components/ui';

type SortMode = 'newest' | 'oldest' | 'score-high' | 'score-low';

export function HistoryPage({ fallbackMode, onVerify }: { fallbackMode: boolean; onVerify: () => void }) {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [demoItems, setDemoItems] = useState<VerificationResult[]>([]);
  const [usingDemo, setUsingDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'ALL' | Verdict>('ALL');
  const [sort, setSort] = useState<SortMode>('newest');
  const [detail, setDetail] = useState<VerificationResult | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    if (fallbackMode) {
      const local = loadDemoHistory(DEMO_RESULTS);
      setDemoItems(local);
      setItems(local);
      setUsingDemo(true);
      setLoading(false);
      return;
    }
    try {
      const data = await api.getHistory();
      setItems(data.items ?? []);
      setUsingDemo(false);
    } catch {
      const local = loadDemoHistory(DEMO_RESULTS);
      setDemoItems(local);
      setItems(local);
      setUsingDemo(true);
    } finally {
      setLoading(false);
    }
  }, [fallbackMode]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (verdictFilter !== 'ALL' && item.verdict !== verdictFilter) return false;
      if (q && !item.title.toLowerCase().includes(q)) return false;
      return true;
    });
    const sorted = [...filtered];
    switch (sort) {
      case 'oldest':
        sorted.sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
        break;
      case 'score-high':
        sorted.sort((a, b) => pct(b.credibility_score) - pct(a.credibility_score));
        break;
      case 'score-low':
        sorted.sort((a, b) => pct(a.credibility_score) - pct(b.credibility_score));
        break;
      default:
        sorted.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    }
    return sorted;
  }, [items, query, verdictFilter, sort]);

  const openDetail = async (item: HistoryItem) => {
    setError('');
    if (usingDemo) {
      const found = demoItems.find((d) => d.id === item.id);
      if (found) setDetail(found);
      return;
    }
    setDetailLoading(true);
    try {
      setDetail(await api.getHistoryItem(item.id));
    } catch {
      setError('Could not load that verification. It may have been deleted, or the API is unavailable.');
    } finally {
      setDetailLoading(false);
    }
  };

  const remove = async (item: HistoryItem) => {
    setError('');
    if (usingDemo) {
      const next = demoItems.filter((d) => d.id !== item.id);
      setDemoItems(next);
      setItems(next);
      saveDemoHistory(next);
      if (detail?.id === item.id) setDetail(null);
      return;
    }
    try {
      await api.deleteHistoryItem(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      if (detail?.id === item.id) setDetail(null);
    } catch {
      setError('Could not delete that entry. Please check the API connection and try again.');
    }
  };

  if (detail) {
    return (
      <div className="mx-auto max-w-5xl animate-fade-in px-4 py-10 sm:px-6">
        <button type="button" onClick={() => setDetail(null)} className="btn-ghost mb-6">
          <ArrowLeft size={16} aria-hidden /> Back to history
        </button>
        <ResultView result={detail} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl animate-fade-in px-4 py-10 sm:px-6">
      <header className="mb-8">
        <span className="chip !border-sky-500/40 !bg-sky-500/10 !text-sky-400">
          <HistoryIcon size={13} aria-hidden /> Verification history
        </span>
        <h1 className="mt-4 text-4xl font-black tracking-tight">Past verifications</h1>
        <p className="muted mt-2 max-w-xl leading-relaxed">
          Search, filter, and reopen everything you have checked.
        </p>
      </header>

      {usingDemo && !loading ? (
        <div className="mb-5">
          <NoticeBanner>
            {fallbackMode
              ? 'Offline fallback is on — showing sample history stored locally in your browser.'
              : 'API unavailable — showing offline fallback history stored locally in your browser. Entries are sample data, not real verifications.'}
          </NoticeBanner>
        </div>
      ) : null}
      {error ? (
        <div className="mb-5">
          <ErrorBanner message={error} />
        </div>
      ) : null}

      <div className="glass mb-6 grid gap-3 rounded-3xl p-4 sm:grid-cols-[1fr_auto_auto] sm:p-5">
        <div className="relative">
          <Search size={16} className="muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden />
          <label htmlFor="history-search" className="sr-only">
            Search history
          </label>
          <input
            id="history-search"
            type="search"
            placeholder="Search by title or claim…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input-field !pl-10"
          />
        </div>
        <div>
          <label htmlFor="history-verdict" className="sr-only">
            Filter by verdict
          </label>
          <select
            id="history-verdict"
            value={verdictFilter}
            onChange={(e) => setVerdictFilter(e.target.value as 'ALL' | Verdict)}
            className="input-field sm:w-44"
          >
            <option value="ALL">All verdicts</option>
            {ALL_VERDICTS.map((v) => (
              <option key={v} value={v}>
                {verdictMeta(v).label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="history-sort" className="sr-only">
            Sort history
          </label>
          <select
            id="history-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="input-field sm:w-44"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="score-high">Highest score</option>
            <option value="score-low">Lowest score</option>
          </select>
        </div>
      </div>

      {loading || detailLoading ? (
        <div className="glass flex items-center justify-center gap-3 rounded-3xl px-6 py-16" role="status">
          <Loader2 size={20} className="animate-spin text-sky-400" aria-hidden />
          <span className="muted text-sm font-medium">Loading history…</span>
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          title={items.length === 0 ? 'No verifications yet' : 'Nothing matches those filters'}
          sub={
            items.length === 0
              ? 'Verify your first story and it will appear here for quick reference.'
              : 'Try a different search term, verdict, or sort order.'
          }
          action={
            items.length === 0 ? (
              <button type="button" onClick={onVerify} className="btn-primary">
                Verify a Story
              </button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-3">
          {visible.map((item) => (
            <li key={item.id} className="glass flex items-center gap-4 rounded-3xl px-5 py-4 transition hover:-translate-y-0.5">
              <div
                className="hidden h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border-2 sm:flex"
                style={{ borderColor: verdictMeta(item.verdict).hex }}
                aria-hidden
              >
                <span className="text-lg font-black leading-none" style={{ color: verdictMeta(item.verdict).hex }}>
                  {pct(item.credibility_score)}
                </span>
                <span className="muted text-[9px] font-semibold uppercase tracking-wide">score</span>
              </div>
              <button type="button" onClick={() => void openDetail(item)} className="min-w-0 flex-1 text-left">
                <span className="block truncate font-semibold">{item.title || 'Untitled verification'}</span>
                <span className="mt-1.5 flex flex-wrap items-center gap-2">
                  <VerdictBadge verdict={item.verdict} />
                  <span className="muted text-xs capitalize">{String(item.input_type)}</span>
                  <span className="muted text-xs">· {formatDate(item.created_at)}</span>
                  <span className="muted text-xs">· {pct(item.confidence)}% confidence</span>
                  <span className="muted text-xs sm:hidden">· score {pct(item.credibility_score)}/100</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => void remove(item)}
                className="btn-ghost shrink-0 !rounded-xl !px-2.5 !py-2.5 hover:!border-red-500/60 hover:!text-red-500"
                aria-label={`Delete verification: ${item.title}`}
              >
                <Trash2 size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
