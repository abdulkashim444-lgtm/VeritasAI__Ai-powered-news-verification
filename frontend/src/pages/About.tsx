import { ArrowRight, Eye, Globe, HeartHandshake, Scale, ShieldCheck } from 'lucide-react';
import { ALL_VERDICTS, verdictMeta } from '../utils/format';
import { VerdictBadge } from '../components/VerdictBadge';
import { SectionHeading } from '../components/ui';

const PRINCIPLES = [
  {
    icon: Scale,
    title: 'Claims, not vibes',
    text: 'VeritasAI breaks content into individual checkable claims and judges each one on evidence — a story can be partly right and partly wrong.',
  },
  {
    icon: Eye,
    title: 'Explainable by default',
    text: 'Every verdict comes with reasoning, evidence, and risk signals. If we cannot show our work, we say the claim is unverified.',
  },
  {
    icon: HeartHandshake,
    title: 'Humans stay in charge',
    text: 'AI assessments support your judgment; they do not replace primary sources, experts, or your own critical thinking.',
  },
  {
    icon: Globe,
    title: 'Built for how misinformation spreads',
    text: 'Links, headlines, forwarded messages, screenshots, and memes — checked in the form they actually reached you.',
  },
];

export function About({ onVerify }: { onVerify: () => void }) {
  return (
    <div className="mx-auto max-w-5xl animate-fade-in px-4 py-10 sm:px-6">
      <header className="mb-12 text-center">
        <span className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-glow">
          <ShieldCheck size={32} aria-hidden />
        </span>
        <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
          About <span className="gradient-text">VeritasAI</span>
        </h1>
        <p className="muted mx-auto mt-4 max-w-2xl text-lg leading-relaxed">
          VeritasAI is an AI-powered news verification and misinformation intelligence platform.
          Our mission is simple: help anyone answer “is this true?” in seconds — with evidence
          and explanation, not just a label.
        </p>
        <p className="mt-4 font-bold text-sky-400">Verify Before You Trust.</p>
      </header>

      <section aria-label="Our principles" className="grid gap-4 sm:grid-cols-2">
        {PRINCIPLES.map((p) => (
          <article key={p.title} className="glass rounded-3xl p-6 transition hover:-translate-y-1">
            <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600/25 to-cyan-500/25 text-sky-400">
              <p.icon size={21} aria-hidden />
            </span>
            <h2 className="font-bold">{p.title}</h2>
            <p className="muted mt-1.5 text-sm leading-relaxed">{p.text}</p>
          </article>
        ))}
      </section>

      <section className="mt-16" aria-label="Verdict guide">
        <SectionHeading
          eyebrow="Verdict guide"
          title="Five verdicts, honestly graded"
          sub="Reality is rarely binary. These levels capture everything from solidly supported to impossible to settle."
        />
        <ul className="space-y-3">
          {ALL_VERDICTS.map((verdict) => (
            <li key={verdict} className="glass flex flex-col gap-2 rounded-3xl px-6 py-5 sm:flex-row sm:items-center sm:gap-5">
              <span className="shrink-0">
                <VerdictBadge verdict={verdict} large />
              </span>
              <p className="muted leading-relaxed">
                {verdict === 'TRUE' && 'The claim is supported by reliable evidence and consistent with authoritative sources.'}
                {verdict === 'FALSE' && 'The claim is contradicted by reliable evidence. Sharing it would spread misinformation.'}
                {verdict === 'MISLEADING' && 'The content may contain true elements, but framing, omission, or manipulation distorts the conclusion.'}
                {verdict === 'PARTIALLY_TRUE' && 'Some elements check out and others do not. The true parts do not rescue the false ones.'}
                {verdict === 'UNVERIFIED' && 'There is not enough reliable evidence to decide. Treat with caution and look for primary sources.'}
                <span className="sr-only"> {verdictMeta(verdict).description}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="glass mt-16 rounded-3xl p-6 sm:p-8" aria-label="Limitations">
        <h2 className="text-xl font-extrabold">Honest limitations</h2>
        <ul className="muted mt-4 list-inside list-disc space-y-2.5 leading-relaxed">
          <li>VeritasAI produces an AI-generated assessment. It can be wrong, especially on fast-moving or niche topics.</li>
          <li>Credibility scores are AI-derived estimates, not measurements of truth.</li>
          <li>Misinformation signals are patterns to investigate, not proof of falsehood.</li>
          <li>When external evidence search is not configured, assessments rely on the submitted content and model knowledge, and say so.</li>
          <li>For medical, legal, financial, or safety decisions, always consult qualified professionals and primary sources.</li>
        </ul>
        <button type="button" onClick={onVerify} className="btn-primary mt-7">
          Try a verification <ArrowRight size={16} aria-hidden />
        </button>
      </section>
    </div>
  );
}
