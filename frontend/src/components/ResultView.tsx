import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  ChevronDown,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Lightbulb,
  Scale,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import type { Claim, EvidenceSource, VerificationResult } from '../types';
import { formatDate, pct, verdictMeta } from '../utils/format';
import { BreakdownBar, ScoreDial } from './ScoreDial';
import { VerdictBadge } from './VerdictBadge';
import { DemoBadge } from './ui';

function ClaimCard({ claim, index }: { claim: Claim; index: number }) {
  const [open, setOpen] = useState(index === 0);
  return (
    <article className="glass-soft overflow-hidden rounded-2xl">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start gap-3 px-5 py-4 text-left"
      >
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-xs font-black text-sky-400">
          {index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug">{claim.claim}</span>
          <span className="mt-2 flex flex-wrap items-center gap-2">
            <VerdictBadge verdict={claim.verdict} />
            <span className="muted text-xs font-medium">{pct(claim.confidence)}% confidence</span>
          </span>
        </span>
        <ChevronDown
          size={18}
          aria-hidden
          className={`muted mt-1 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? (
        <div className="animate-fade-in space-y-4 border-t px-5 py-4" style={{ borderColor: 'var(--border)' }}>
          {claim.evidence ? (
            <div>
              <h4 className="mb-1 text-xs font-bold uppercase tracking-widest text-sky-400">Evidence</h4>
              <p className="muted text-sm leading-relaxed">{claim.evidence}</p>
            </div>
          ) : null}
          {claim.explanation ? (
            <div>
              <h4 className="mb-1 text-xs font-bold uppercase tracking-widest text-sky-400">Explanation</h4>
              <p className="muted text-sm leading-relaxed">{claim.explanation}</p>
            </div>
          ) : null}
          {(claim.supporting_sources?.length ?? 0) > 0 || (claim.contradicting_sources?.length ?? 0) > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {(claim.supporting_sources?.length ?? 0) > 0 ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-500">
                    <ThumbsUp size={13} aria-hidden /> Supporting
                  </p>
                  <ul className="muted space-y-1 text-sm">
                    {claim.supporting_sources.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {(claim.contradicting_sources?.length ?? 0) > 0 ? (
                <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-red-500">
                    <ThumbsDown size={13} aria-hidden /> Contradicting
                  </p>
                  <ul className="muted space-y-1 text-sm">
                    {claim.contradicting_sources.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

const STANCE_META: Record<string, { label: string; className: string }> = {
  supports: { label: 'Supports', className: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40' },
  contradicts: { label: 'Contradicts', className: 'bg-red-500/15 text-red-500 border-red-500/40' },
  neutral: { label: 'Neutral', className: 'bg-slate-500/15 text-slate-400 border-slate-500/40' },
};

function SourceRow({ source }: { source: EvidenceSource }) {
  const stance = STANCE_META[source.stance] ?? STANCE_META.neutral;
  const reliability = pct(source.reliability);
  return (
    <li className="glass-soft flex flex-col gap-2 rounded-2xl px-5 py-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{source.title || 'Untitled source'}</p>
        <p className="muted mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span>{source.domain}</span>
          {source.source_type ? <span>· {source.source_type}</span> : null}
          {source.published_at ? (
            <span className="inline-flex items-center gap-1">
              · <Calendar size={11} aria-hidden /> {formatDate(source.published_at)}
            </span>
          ) : null}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${stance.className}`}>
          {stance.label}
        </span>
        <span className="text-right">
          <span className="block text-sm font-extrabold">{reliability}%</span>
          <span className="muted block text-[10px] font-medium uppercase tracking-wide">reliability</span>
        </span>
        {source.url ? (
          <a
            href={source.url}
            target="_blank"
            rel="noreferrer noopener"
            className="btn-ghost !rounded-lg !px-2 !py-2"
            aria-label={`Open source: ${source.title || source.domain}`}
          >
            <ExternalLink size={15} aria-hidden />
          </a>
        ) : null}
      </div>
    </li>
  );
}

export function ResultView({ result }: { result: VerificationResult }) {
  const meta = verdictMeta(result.verdict);
  const confidence = pct(result.confidence);
  const evidence = result.evidence?.length ? result.evidence : result.sources ?? [];
  const breakdown = result.score_breakdown ?? {
    evidence_quality: 0,
    source_reliability: 0,
    claim_consistency: 0,
    context_completeness: 0,
  };
  const insufficientEvidence =
    result.verdict === 'UNVERIFIED' || (result.claims?.length ?? 0) === 0;

  return (
    <section aria-label="Verification result" className="animate-fade-up space-y-6">
      {/* Verdict header */}
      <div className="glass relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
          style={{ background: meta.hex }}
        />
        <div className="relative flex flex-col items-start gap-8 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {result.demo ? <DemoBadge /> : null}
              {result.cached ? (
                <span
                  className="chip"
                  title={
                    result.cached_at
                      ? `Stored answer from ${formatDate(result.cached_at)} — same question asked before`
                      : 'Stored answer — same question asked before'
                  }
                >
                  Cached result
                </span>
              ) : null}
              <span className="chip capitalize">{String(result.input_type)} input</span>
              <span className="chip">
                <Calendar size={12} aria-hidden /> {formatDate(result.created_at)}
              </span>
            </div>
            <h2 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
              {result.title || 'Verification result'}
            </h2>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <div
                className={`-rotate-2 rounded-xl border-4 px-5 py-2 text-2xl font-black uppercase tracking-widest sm:text-3xl ${meta.badgeClass}`}
                aria-label={`Verdict: ${meta.label}`}
              >
                {meta.label}
              </div>
              <div>
                <p className="text-xl font-extrabold">{confidence}% confidence</p>
                <p className="muted text-sm">{meta.description}</p>
              </div>
            </div>

            {result.summary ? (
              <p className="muted mt-6 max-w-3xl leading-relaxed">{result.summary}</p>
            ) : null}

            {insufficientEvidence ? (
              <p className="mt-5 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-500">
                <AlertTriangle size={17} className="mt-0.5 shrink-0" aria-hidden />
                Insufficient evidence: VeritasAI could not find enough reliable material to settle this
                confidently. Treat the verdict as provisional and check primary sources.
              </p>
            ) : null}
          </div>

          <div className="mx-auto shrink-0 text-center lg:mx-0">
            <ScoreDial score={result.credibility_score} />
            <p className="muted mt-2 text-xs">AI-derived credibility assessment</p>
          </div>
        </div>

        <div className="relative mt-8 border-t pt-6" style={{ borderColor: 'var(--border)' }}>
          <h3 className="mb-4 text-sm font-bold uppercase tracking-widest text-sky-400">
            Score breakdown
          </h3>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <BreakdownBar label="Evidence quality" value={breakdown.evidence_quality} />
            <BreakdownBar label="Source reliability" value={breakdown.source_reliability} />
            <BreakdownBar label="Claim consistency" value={breakdown.claim_consistency} />
            <BreakdownBar label="Context completeness" value={breakdown.context_completeness} />
          </div>
          <p className="muted mt-3 text-xs">
            Breakdown of the AI-derived credibility assessment — an estimate, not a measurement of truth.
          </p>
        </div>
      </div>

      {/* Article metadata */}
      {result.article ? (
        <div className="glass rounded-3xl p-6">
          <h3 className="mb-4 flex items-center gap-2 font-bold">
            <FileText size={18} className="text-sky-400" aria-hidden /> Article details
          </h3>
          <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="muted text-xs font-semibold uppercase tracking-wide">Publisher</dt>
              <dd className="mt-1 font-semibold">{result.article.publisher || '—'}</dd>
            </div>
            <div>
              <dt className="muted text-xs font-semibold uppercase tracking-wide">Domain</dt>
              <dd className="mt-1 font-semibold">{result.article.domain || '—'}</dd>
            </div>
            <div>
              <dt className="muted text-xs font-semibold uppercase tracking-wide">Author</dt>
              <dd className="mt-1 font-semibold">{result.article.author || 'Not listed'}</dd>
            </div>
            <div>
              <dt className="muted text-xs font-semibold uppercase tracking-wide">Published</dt>
              <dd className="mt-1 font-semibold">{formatDate(result.article.published_at)}</dd>
            </div>
            <div>
              <dt className="muted text-xs font-semibold uppercase tracking-wide">Length</dt>
              <dd className="mt-1 font-semibold">{result.article.length?.toLocaleString() ?? '—'} words</dd>
            </div>
            <div>
              <dt className="muted text-xs font-semibold uppercase tracking-wide">Claims detected</dt>
              <dd className="mt-1 font-semibold">{result.article.claims_detected ?? result.claims?.length ?? 0}</dd>
            </div>
          </dl>
        </div>
      ) : null}

      {/* Claims */}
      {(result.claims?.length ?? 0) > 0 ? (
        <div className="glass rounded-3xl p-6">
          <h3 className="mb-1 flex items-center gap-2 font-bold">
            <Scale size={18} className="text-sky-400" aria-hidden /> Claim-by-claim analysis
          </h3>
          <p className="muted mb-5 text-sm">
            {result.claims.length} claim{result.claims.length === 1 ? '' : 's'} extracted and assessed
            individually. Expand any claim for its evidence and explanation.
          </p>
          <div className="space-y-3">
            {result.claims.map((claim, i) => (
              <ClaimCard key={`${claim.claim}-${i}`} claim={claim} index={i} />
            ))}
          </div>
        </div>
      ) : null}

      {/* Evidence / sources */}
      <div className="glass rounded-3xl p-6">
        <h3 className="mb-1 flex items-center gap-2 font-bold">
          <BookOpen size={18} className="text-sky-400" aria-hidden /> Evidence &amp; sources
        </h3>
        {result.evidence_configured === false ? (
          <p className="muted mt-3 flex items-start gap-2 text-sm leading-relaxed">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-500" aria-hidden />
            External evidence search is not currently configured. This assessment is based on the
            submitted content and model knowledge only, so weigh it accordingly.
          </p>
        ) : evidence.length > 0 ? (
          <>
            <p className="muted mb-5 text-sm">
              Sources consulted, with their stance toward the claim and an estimated reliability.
            </p>
            <ul className="space-y-3">
              {evidence.map((source, i) => (
                <SourceRow key={`${source.url}-${i}`} source={source} />
              ))}
            </ul>
          </>
        ) : (
          <p className="muted mt-3 text-sm leading-relaxed">
            No external sources were returned for this analysis. Insufficient evidence can itself be a
            signal — check primary or authoritative sources before sharing.
          </p>
        )}
      </div>

      {/* Reasoning + risk */}
      <div className="grid gap-6 lg:grid-cols-2">
        {(result.reasoning?.length ?? 0) > 0 ? (
          <div className="glass rounded-3xl p-6">
            <h3 className="mb-4 flex items-center gap-2 font-bold">
              <Sparkles size={18} className="text-sky-400" aria-hidden /> Why VeritasAI reached this verdict
            </h3>
            <ul className="space-y-3">
              {result.reasoning.map((reason, i) => (
                <li key={`${reason}-${i}`} className="glass-soft flex gap-3 rounded-2xl px-4 py-3 text-sm leading-relaxed">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-500/15 text-[11px] font-black text-sky-400">
                    {i + 1}
                  </span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="glass rounded-3xl p-6">
          <h3 className="mb-4 flex items-center gap-2 font-bold">
            <ShieldAlert size={18} className="text-amber-500" aria-hidden /> Risk factors &amp;
            misinformation signals
          </h3>
          {(result.risk_factors?.length ?? 0) > 0 ? (
            <ul className="space-y-2.5">
              {result.risk_factors.map((risk) => (
                <li
                  key={risk}
                  className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm"
                >
                  <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-500" aria-hidden />
                  {risk}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted text-sm leading-relaxed">
              No significant misinformation signals were detected in this content.
            </p>
          )}
          <p className="muted mt-4 text-xs leading-relaxed">
            Signals are patterns often associated with misleading content. They are indicators to
            investigate, not proof that something is false.
          </p>
        </div>
      </div>

      {/* Image analysis */}
      {result.image_analysis ? (
        <div className="glass rounded-3xl p-6">
          <h3 className="mb-4 flex items-center gap-2 font-bold">
            <ImageIcon size={18} className="text-sky-400" aria-hidden /> Image analysis
            <span className="muted text-sm font-medium">
              · {pct(result.image_analysis.confidence)}% confidence
            </span>
          </h3>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h4 className="mb-1.5 text-xs font-bold uppercase tracking-widest text-sky-400">
                Extracted text (OCR)
              </h4>
              <blockquote className="glass-soft rounded-2xl px-4 py-3 text-sm leading-relaxed">
                {result.image_analysis.ocr_text || 'No readable text was extracted from this image.'}
              </blockquote>
              {(result.image_analysis.detected_claims?.length ?? 0) > 0 ? (
                <>
                  <h4 className="mb-1.5 mt-4 text-xs font-bold uppercase tracking-widest text-sky-400">
                    Detected claims
                  </h4>
                  <ul className="muted list-inside list-disc space-y-1 text-sm">
                    {result.image_analysis.detected_claims.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
            <div className="space-y-4">
              <div>
                <h4 className="mb-1.5 text-xs font-bold uppercase tracking-widest text-sky-400">
                  Context analysis
                </h4>
                <p className="muted text-sm leading-relaxed">{result.image_analysis.context_analysis}</p>
              </div>
              <div>
                <h4 className="mb-1.5 text-xs font-bold uppercase tracking-widest text-amber-500">
                  Potential risk
                </h4>
                <p className="muted text-sm leading-relaxed">{result.image_analysis.potential_risk}</p>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Recommendation + disclaimer */}
      {result.recommendation ? (
        <div className="rounded-3xl border border-sky-500/40 bg-gradient-to-br from-blue-600/15 to-cyan-500/10 p-6">
          <h3 className="mb-2 flex items-center gap-2 font-bold text-sky-400">
            <Lightbulb size={18} aria-hidden /> Recommendation
          </h3>
          <p className="leading-relaxed">{result.recommendation}</p>
        </div>
      ) : null}

      <p className="muted px-2 text-center text-xs leading-relaxed">
        AI-generated assessment. Verify important information with primary or authoritative sources.
        {result.demo ? ' This is a demo analysis with sample data, not a real verification.' : ''}
      </p>
    </section>
  );
}
