import type { Verdict } from '../types';

export interface VerdictMeta {
  label: string;
  hex: string;
  badgeClass: string;
  textClass: string;
  ringClass: string;
  description: string;
}

export const VERDICT_META: Record<Verdict, VerdictMeta> = {
  TRUE: {
    label: 'TRUE',
    hex: '#22c55e',
    badgeClass: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40',
    textClass: 'text-emerald-500',
    ringClass: 'border-emerald-500/50',
    description: 'Supported by reliable evidence.',
  },
  FALSE: {
    label: 'FALSE',
    hex: '#ef4444',
    badgeClass: 'bg-red-500/15 text-red-500 border-red-500/40',
    textClass: 'text-red-500',
    ringClass: 'border-red-500/50',
    description: 'Contradicted by reliable evidence.',
  },
  MISLEADING: {
    label: 'MISLEADING',
    hex: '#f59e0b',
    badgeClass: 'bg-amber-500/15 text-amber-500 border-amber-500/40',
    textClass: 'text-amber-500',
    ringClass: 'border-amber-500/50',
    description: 'Framing or context distorts the facts.',
  },
  PARTIALLY_TRUE: {
    label: 'PARTIALLY TRUE',
    hex: '#f59e0b',
    badgeClass: 'bg-amber-500/15 text-amber-500 border-amber-500/40',
    textClass: 'text-amber-500',
    ringClass: 'border-amber-500/50',
    description: 'Some elements check out; others do not.',
  },
  UNVERIFIED: {
    label: 'UNVERIFIED',
    hex: '#94a3b8',
    badgeClass: 'bg-slate-500/15 text-slate-400 border-slate-500/40',
    textClass: 'text-slate-400',
    ringClass: 'border-slate-500/50',
    description: 'Not enough reliable evidence to decide.',
  },
};

export function verdictMeta(verdict: string): VerdictMeta {
  return VERDICT_META[verdict as Verdict] ?? VERDICT_META.UNVERIFIED;
}

export const ALL_VERDICTS: Verdict[] = ['TRUE', 'FALSE', 'MISLEADING', 'PARTIALLY_TRUE', 'UNVERIFIED'];

/** Normalise a 0–1 or 0–100 value to a 0–100 percentage. */
export function pct(value: number | null | undefined): number {
  if (value === null || value === undefined || Number.isNaN(value)) return 0;
  const scaled = value <= 1 ? value * 100 : value;
  return Math.max(0, Math.min(100, Math.round(scaled)));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Unknown date';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function scoreColor(score: number): string {
  if (score >= 70) return '#22c55e';
  if (score >= 45) return '#f59e0b';
  if (score >= 25) return '#f97316';
  return '#ef4444';
}
