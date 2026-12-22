import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';

export const LOADING_STAGES = [
  'Extracting claims...',
  'Analyzing sources...',
  'Checking evidence...',
  'Evaluating credibility...',
  'Generating explanation...',
];

/**
 * Cycles through the real pipeline stage labels while a request is in flight.
 * It only finishes when the parent unmounts it (i.e. the response arrives);
 * the final stage holds rather than pretending to complete early.
 */
export function LoadingStages() {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStage((s) => Math.min(s + 1, LOADING_STAGES.length - 1));
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="glass animate-fade-in rounded-3xl px-6 py-12 text-center" role="status" aria-live="polite">
      <div className="animate-pulse-ring mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white">
        <ShieldCheck size={30} aria-hidden />
      </div>
      <p className="text-lg font-bold">{LOADING_STAGES[stage]}</p>
      <p className="muted mt-1 text-sm">VeritasAI is examining this content. This usually takes a few seconds.</p>
      <ol className="mx-auto mt-8 max-w-sm space-y-2.5 text-left">
        {LOADING_STAGES.map((label, i) => (
          <li
            key={label}
            className={`flex items-center gap-2.5 text-sm transition ${
              i === stage ? 'font-semibold text-sky-400' : i < stage ? 'muted' : 'muted opacity-50'
            }`}
          >
            {i < stage ? (
              <CheckCircle2 size={16} className="shrink-0 text-emerald-500" aria-hidden />
            ) : i === stage ? (
              <Loader2 size={16} className="shrink-0 animate-spin" aria-hidden />
            ) : (
              <span className="h-4 w-4 shrink-0 rounded-full border border-current opacity-40" aria-hidden />
            )}
            {label.replace('...', '')}
          </li>
        ))}
      </ol>
    </div>
  );
}
