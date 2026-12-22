import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Camera,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  FileSearch,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  MessageSquare,
  Newspaper,
  Radio,
  Scale,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Type,
  Zap,
} from 'lucide-react';
import { DEMO_FALSE } from '../data/demo';
import { BreakdownBar, ScoreDial } from '../components/ScoreDial';
import { VerdictBadge } from '../components/VerdictBadge';
import { DemoBadge, ErrorBanner, SectionHeading } from '../components/ui';
import { api, ApiError } from '../services/api';
import { isValidHttpUrl } from '../utils/format';
import type { VerificationResult } from '../types';

interface Props {
  onVerify: () => void;
  onLiveResult: (result: VerificationResult) => void;
  onIntelligence: () => void;
}

const STEPS = [
  { icon: FileSearch, title: 'Submit content', text: 'Paste a URL, headline, claim, article text, or upload a screenshot.' },
  { icon: Layers, title: 'Extract claims', text: 'VeritasAI breaks the content into individual, checkable claims.' },
  { icon: BookOpen, title: 'Check evidence', text: 'Each claim is weighed against sources, context, and consistency.' },
  { icon: Scale, title: 'Score credibility', text: 'You get a verdict, confidence, and an AI-derived credibility score.' },
  { icon: Sparkles, title: 'Explain the verdict', text: 'Reasoning, risk signals, and a recommendation — never a black box.' },
];

const INPUTS = [
  { icon: Link2, label: 'Article URL' },
  { icon: Newspaper, label: 'News text' },
  { icon: Type, label: 'Headline' },
  { icon: MessageSquare, label: 'Claim' },
  { icon: ImageIcon, label: 'Image' },
  { icon: Camera, label: 'Screenshot' },
  { icon: Globe, label: 'Social media text' },
];

const FEATURES = [
  { icon: ShieldCheck, title: 'AI Fact Verification', text: 'Claim-level verdicts: TRUE, FALSE, MISLEADING, PARTIALLY TRUE, or UNVERIFIED.' },
  { icon: BarChart3, title: 'Credibility Scoring', text: 'A 0–100 score with a transparent breakdown of what drives it.' },
  { icon: Layers, title: 'Claim Extraction', text: 'Long articles are decomposed into the claims that actually matter.' },
  { icon: BookOpen, title: 'Evidence Analysis', text: 'Supporting and contradicting evidence, laid out side by side.' },
  { icon: Globe, title: 'Source Reliability', text: 'Every source is rated so you can judge who to trust.' },
  { icon: ScanSearch, title: 'Image Analysis', text: 'OCR, detected claims, and context checks for screenshots and memes.' },
  { icon: Eye, title: 'Explainable AI', text: 'Every verdict ships with the reasoning behind it.' },
  { icon: History, title: 'Verification History', text: 'Revisit, search, and compare your past checks.' },
  { icon: ShieldAlert, title: 'Risk Detection', text: 'Misinformation signals flagged before you hit share.' },
  { icon: Zap, title: 'Misinformation Intelligence', text: 'Trends, risk categories, and signal patterns across verifications.' },
];

const TECH = [
  { icon: Sparkles, label: 'Gemini AI' },
  { icon: Globe, label: 'React' },
  { icon: Type, label: 'TypeScript' },
  { icon: Zap, label: 'FastAPI' },
  { icon: Database, label: 'PostgreSQL' },
  { icon: Cpu, label: 'Redis' },
  { icon: Link2, label: 'REST API' },
  { icon: Layers, label: 'Docker' },
];

/**
 * Real live-verification entry point in the hero: paste a claim or an
 * article URL and it runs the actual /api/verify pipeline. Nothing here
 * is sample data — if the backend is in its offline fallback state, the
 * returned result is badged as such.
 */
function LiveCheckCard({ onLiveResult }: { onLiveResult: (result: VerificationResult) => void }) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<VerificationResult | null>(null);

  const runLiveCheck = async () => {
    const value = input.trim();
    setError('');
    if (!value) {
      setError('Paste a real headline, claim, or article URL to check it live.');
      return;
    }
    const isUrl = isValidHttpUrl(value);
    if (!isUrl && value.length < 10) {
      setError('Enter a claim of at least 10 characters, or paste a full article URL.');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const response = isUrl ? await api.verifyUrl(value) : await api.verifyText(value);
      setResult(response);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Live verification failed. Please try again in a moment.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass relative rounded-3xl p-6 text-left shadow-glow">
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-bold">
          <span className="relative flex h-2.5 w-2.5" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>
          Live verification
        </p>
        <span className="chip !border-emerald-500/40 !bg-emerald-500/10 !text-emerald-400">
          <Radio size={12} aria-hidden /> Real articles &amp; claims
        </span>
      </div>

      <label htmlFor="hero-live-input" className="mb-1.5 block text-sm font-semibold">
        Paste a headline, claim, or article URL
      </label>
      <textarea
        id="hero-live-input"
        rows={3}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="e.g. a viral WhatsApp forward, a news headline, or https://… article link"
        className="input-field resize-none leading-relaxed"
      />
      <button
        type="button"
        onClick={() => void runLiveCheck()}
        disabled={loading}
        className="btn-primary mt-3 w-full !py-3 !text-base"
      >
        {loading ? (
          <>
            <Loader2 size={18} className="animate-spin" aria-hidden /> Checking live…
          </>
        ) : (
          <>
            <ShieldCheck size={18} aria-hidden /> Check it live
          </>
        )}
      </button>
      <p className="muted mt-2 text-center text-xs">
        Runs the real verification pipeline — claim extraction, evidence, credibility score.
      </p>

      {error ? (
        <div className="mt-4">
          <ErrorBanner message={error} />
        </div>
      ) : null}

      {result ? (
        <div className="animate-fade-in">
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <VerdictBadge verdict={result.verdict} large />
            <span className="muted text-sm font-medium">{result.confidence}% confidence</span>
            {result.demo ? <DemoBadge /> : null}
          </div>
          {result.demo ? (
            <p className="muted mt-2 text-xs leading-relaxed">
              The live AI backend is not configured yet, so this is the clearly-labeled offline
              fallback — connect Gemini on the server for real verdicts.
            </p>
          ) : null}
          <p className="mt-3 font-semibold leading-snug">{result.title}</p>
          <div className="mt-4 flex items-center gap-5">
            <ScoreDial score={result.credibility_score} size={104} />
            <div className="min-w-0 flex-1 space-y-3">
              <BreakdownBar label="Evidence quality" value={result.score_breakdown.evidence_quality} />
              <BreakdownBar label="Source reliability" value={result.score_breakdown.source_reliability} />
              <BreakdownBar label="Claim consistency" value={result.score_breakdown.claim_consistency} />
            </div>
          </div>
          <p className="muted mt-4 line-clamp-3 text-sm leading-relaxed">{result.summary}</p>
          <p className="muted mt-3 flex items-center gap-1.5 text-xs">
            <BookOpen size={13} aria-hidden />
            {result.claims.length} claims extracted · {result.evidence.length} evidence sources ·{' '}
            {result.risk_factors.length} risk signals flagged
          </p>
          <button type="button" onClick={() => onLiveResult(result)} className="btn-ghost mt-4 w-full">
            Open full analysis <ArrowRight size={16} aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Landing({ onVerify, onLiveResult, onIntelligence }: Props) {
  return (
    <div className="animate-fade-in">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden />
        <div
          className="pointer-events-none absolute left-1/2 top-[-180px] h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-blue-600/25 blur-3xl"
          aria-hidden
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-2 lg:pt-24">
          <div className="animate-fade-up text-center lg:text-left">
            <span className="chip !border-sky-500/40 !bg-sky-500/10 !text-sky-400">
              <Sparkles size={13} aria-hidden /> AI-powered fact verification
            </span>
            <h1 className="mt-6 text-5xl font-black leading-[1.05] tracking-tight sm:text-6xl xl:text-7xl">
              Know What&rsquo;s <span className="gradient-text">True.</span>
            </h1>
            <p className="mt-5 text-xl font-semibold sm:text-2xl">
              AI-powered news verification and misinformation intelligence.
            </p>
            <p className="muted mx-auto mt-4 max-w-xl leading-relaxed lg:mx-0">
              Paste a link, claim, or screenshot and VeritasAI extracts the claims, checks the
              evidence, scores credibility, and explains its verdict — so you can verify before
              you trust, and before you share.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
              <button type="button" onClick={onVerify} className="btn-primary !px-7 !py-3.5 !text-base">
                Verify a Story <ArrowRight size={18} aria-hidden />
              </button>
              <button type="button" onClick={onVerify} className="btn-ghost !px-7 !py-3.5 !text-base">
                <Radio size={18} aria-hidden /> Check a Live Claim
              </button>
            </div>
            <ul className="muted mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm lg:justify-start">
              {['5 verdict levels', 'Explainable reasoning', 'Image & screenshot checks'].map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-500" aria-hidden /> {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="animate-fade-up" style={{ animationDelay: '0.12s' }}>
            <LiveCheckCard onLiveResult={onLiveResult} />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6" aria-labelledby="how-heading">
        <SectionHeading
          eyebrow="How it works"
          title="From claim to verdict in five steps"
          sub="A transparent pipeline — you see the claims, the evidence, and the reasoning, not just a label."
        />
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((step, i) => (
            <li key={step.title} className="glass rounded-3xl p-5 transition hover:-translate-y-1">
              <div className="mb-4 flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600/25 to-cyan-500/25 text-sky-400">
                  <step.icon size={21} aria-hidden />
                </span>
                <span className="text-3xl font-black text-sky-500/25" aria-hidden>
                  {i + 1}
                </span>
              </div>
              <h3 className="font-bold">{step.title}</h3>
              <p className="muted mt-1.5 text-sm leading-relaxed">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Supported inputs */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6" aria-labelledby="inputs-heading">
        <SectionHeading
          eyebrow="Supported inputs"
          title="Check it however it reached you"
          sub="Misinformation arrives as links, screenshots, and forwarded text. VeritasAI accepts all of them."
        />
        <ul className="flex flex-wrap justify-center gap-3">
          {INPUTS.map((input) => (
            <li key={input.label}>
              <button
                type="button"
                onClick={onVerify}
                className="glass inline-flex items-center gap-2.5 rounded-2xl px-5 py-3.5 font-semibold transition hover:-translate-y-0.5 hover:border-sky-500/50"
              >
                <input.icon size={19} className="text-sky-400" aria-hidden />
                {input.label}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6" aria-labelledby="features-heading">
        <SectionHeading
          eyebrow="Features"
          title="Built for the speed of the feed"
          sub="Everything you need to slow down a viral claim and see what actually holds up."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="glass rounded-3xl p-5 transition hover:-translate-y-1">
              <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600/25 to-cyan-500/25 text-sky-400">
                <feature.icon size={21} aria-hidden />
              </span>
              <h3 className="font-bold leading-snug">{feature.title}</h3>
              <p className="muted mt-1.5 text-sm leading-relaxed">{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Example analysis */}
      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6" aria-labelledby="example-heading">
        <SectionHeading
          eyebrow="Example analysis"
          title="See a verdict up close"
          sub="An illustrative example of the verdict stamp, credibility score, claim analysis, and evidence layout. Your own checks above and in Verify run live on real content."
        />
        <div className="glass rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3">
            <DemoBadge />
            <span className="muted inline-flex items-center gap-1.5 text-sm">
              <FileText size={15} aria-hidden /> Sample data — not a real verification
            </span>
          </div>
          <h3 className="mt-4 text-xl font-extrabold leading-snug">{DEMO_FALSE.title}</h3>
          <div className="mt-6 flex flex-col items-start gap-6 sm:flex-row sm:items-center">
            <ScoreDial score={DEMO_FALSE.credibility_score} size={140} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <VerdictBadge verdict={DEMO_FALSE.verdict} large />
                <span className="font-semibold">{DEMO_FALSE.confidence}% confidence</span>
              </div>
              <p className="muted mt-3 leading-relaxed">{DEMO_FALSE.summary}</p>
              <button type="button" onClick={onVerify} className="btn-primary mt-5">
                Check a real story <ArrowRight size={16} aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Technology */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6" aria-labelledby="tech-heading">
        <SectionHeading
          eyebrow="Technology"
          title="A modern, production-grade stack"
          sub="Gemini AI reasoning behind a FastAPI service, with PostgreSQL storage and Redis caching."
        />
        <ul className="flex flex-wrap justify-center gap-3">
          {TECH.map((tech) => (
            <li key={tech.label} className="glass inline-flex items-center gap-2.5 rounded-2xl px-5 py-3 font-semibold">
              <tech.icon size={18} className="text-sky-400" aria-hidden />
              {tech.label}
            </li>
          ))}
        </ul>
        <div className="mt-14 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-blue-600 to-cyan-600 px-6 py-12 text-center text-white shadow-glow sm:px-12">
          <h2 className="text-3xl font-black tracking-tight sm:text-4xl">Verify Before You Trust.</h2>
          <p className="mx-auto mt-3 max-w-xl text-blue-100">
            The next viral claim is already in your feed. Check it first — it takes seconds.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onVerify}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 font-bold text-blue-700 transition hover:-translate-y-0.5"
            >
              Verify a Story <ArrowRight size={17} aria-hidden />
            </button>
            <button
              type="button"
              onClick={onIntelligence}
              className="inline-flex items-center gap-2 rounded-xl border border-white/50 px-6 py-3 font-bold text-white transition hover:bg-white/10"
            >
              <BarChart3 size={17} aria-hidden /> Misinformation Intelligence
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
