import { CheckCircle2, HelpCircle, MinusCircle, Scale, XCircle } from 'lucide-react';
import type { Verdict } from '../types';
import { verdictMeta } from '../utils/format';

const ICONS: Record<string, typeof CheckCircle2> = {
  TRUE: CheckCircle2,
  FALSE: XCircle,
  MISLEADING: MinusCircle,
  PARTIALLY_TRUE: Scale,
  UNVERIFIED: HelpCircle,
};

export function VerdictBadge({ verdict, large = false }: { verdict: Verdict | string; large?: boolean }) {
  const meta = verdictMeta(verdict);
  const Icon = ICONS[verdict] ?? HelpCircle;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-bold uppercase tracking-wide ${meta.badgeClass} ${
        large ? 'px-4 py-1.5 text-sm' : 'px-2.5 py-0.5 text-[11px]'
      }`}
    >
      <Icon size={large ? 17 : 13} aria-hidden />
      {meta.label}
    </span>
  );
}
