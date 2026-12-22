import type { IntelligenceStats, VerificationResult } from '../types';

/**
 * Clearly-labeled offline-fallback sample data, shown only when the fallback
 * toggle is on or the live API/Gemini backend is
 * unreachable. Never present this as a real verification.
 */

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export const DEMO_FALSE: VerificationResult = {
  id: 'demo-false-viral-claim',
  created_at: daysAgo(1),
  input_type: 'text',
  title: 'Viral claim: “Drinking hot lemon water cures all viral infections overnight”',
  verdict: 'FALSE',
  confidence: 92,
  credibility_score: 12,
  summary:
    'This is a sample demo analysis. The claim that hot lemon water cures all viral infections overnight is not supported by medical evidence. No authoritative health body recommends it as a cure, and the absolute wording (“all”, “overnight”) is a classic misinformation signal.',
  claims: [
    {
      claim: 'Hot lemon water cures all viral infections overnight.',
      verdict: 'FALSE',
      confidence: 94,
      evidence:
        'No clinical evidence shows lemon water eliminates viral infections. Health authorities describe hydration and rest as supportive care, not a cure.',
      supporting_sources: [],
      contradicting_sources: ['World Health Organization (sample)', 'National health guidance (sample)'],
      explanation:
        'A single home remedy curing every virus contradicts established virology and is unsupported by trials.',
    },
    {
      claim: 'Doctors are hiding this cure from the public.',
      verdict: 'UNVERIFIED',
      confidence: 70,
      evidence: 'No credible evidence of suppression was found in this sample; the claim relies on anecdote.',
      supporting_sources: [],
      contradicting_sources: [],
      explanation: 'Conspiracy framing without documents, named sources, or verifiable records.',
    },
  ],
  evidence: [
    {
      title: 'Sample: Guidance on managing viral illness at home',
      domain: 'who.int',
      source_type: 'International health authority',
      published_at: daysAgo(30),
      stance: 'contradicts',
      reliability: 95,
      url: 'https://www.who.int',
    },
    {
      title: 'Sample: Why “miracle cure” posts spread so fast',
      domain: 'example-factcheck.org',
      source_type: 'Fact-check (sample)',
      published_at: daysAgo(6),
      stance: 'contradicts',
      reliability: 82,
      url: 'https://example.org',
    },
  ],
  sources: [],
  risk_factors: [
    'Absolute cure claim (“all”, “overnight”)',
    'No named medical source',
    'Encourages delaying real treatment',
    'Emotional, share-bait framing',
  ],
  reasoning: [
    'The central claim is absolute and medical, so it requires strong clinical evidence — none was provided.',
    'Authoritative health guidance contradicts the cure claim.',
    'The post uses conspiracy framing instead of verifiable sources.',
  ],
  score_breakdown: {
    evidence_quality: 10,
    source_reliability: 14,
    claim_consistency: 18,
    context_completeness: 8,
  },
  image_analysis: null,
  article: null,
  recommendation:
    'Do not share. For symptoms, follow guidance from a qualified clinician or your national health service.',
  demo: true,
  evidence_configured: true,
};
DEMO_FALSE.sources = DEMO_FALSE.evidence;

export const DEMO_TRUE: VerificationResult = {
  id: 'demo-true-water-boils',
  created_at: daysAgo(2),
  input_type: 'text',
  title: 'Claim: “Water boils at 100°C at standard sea-level pressure”',
  verdict: 'TRUE',
  confidence: 97,
  credibility_score: 96,
  summary:
    'This is a sample demo analysis. At standard atmospheric pressure at sea level, water boils at 100°C (212°F). The claim is consistent with basic physics references, with the usual caveat that boiling point falls at higher altitude.',
  claims: [
    {
      claim: 'Water boils at 100°C at standard sea-level pressure.',
      verdict: 'TRUE',
      confidence: 98,
      evidence: 'Standard physics references define the normal boiling point of water as 100°C at 1 atmosphere.',
      supporting_sources: ['Physics reference tables (sample)'],
      contradicting_sources: [],
      explanation: 'Well-established, repeatedly measured physical constant under stated conditions.',
    },
  ],
  evidence: [
    {
      title: 'Sample: Boiling point reference',
      domain: 'nist.gov',
      source_type: 'Standards body',
      published_at: daysAgo(90),
      stance: 'supports',
      reliability: 97,
      url: 'https://www.nist.gov',
    },
  ],
  sources: [],
  risk_factors: [],
  reasoning: [
    'The claim states its conditions (standard sea-level pressure), which makes it testable.',
    'Reference data agrees with the stated value.',
  ],
  score_breakdown: {
    evidence_quality: 96,
    source_reliability: 97,
    claim_consistency: 95,
    context_completeness: 92,
  },
  image_analysis: null,
  article: null,
  recommendation: 'Safe to share, ideally keeping the “at sea level” condition attached.',
  demo: true,
  evidence_configured: true,
};
DEMO_TRUE.sources = DEMO_TRUE.evidence;

export const DEMO_MISLEADING: VerificationResult = {
  id: 'demo-misleading-chart',
  created_at: daysAgo(4),
  input_type: 'image',
  title: 'Screenshot: “Prices up 300%!” chart with a truncated axis',
  verdict: 'MISLEADING',
  confidence: 84,
  credibility_score: 38,
  summary:
    'This is a sample demo analysis. The underlying rise appears real but small; a truncated chart axis exaggerates it into a dramatic “300%” visual. The framing misleads even where the raw numbers are roughly right.',
  claims: [
    {
      claim: 'Prices have exploded by 300%.',
      verdict: 'MISLEADING',
      confidence: 85,
      evidence: 'Sample data shows a modest increase; the chart axis starts near the baseline value, inflating the visual change.',
      supporting_sources: [],
      contradicting_sources: ['Official statistics release (sample)'],
      explanation: 'Truncated axes are a well-known way to exaggerate small changes.',
    },
  ],
  evidence: [
    {
      title: 'Sample: Official price index release',
      domain: 'example-stats.gov',
      source_type: 'Official statistics (sample)',
      published_at: daysAgo(12),
      stance: 'contradicts',
      reliability: 90,
      url: 'https://example.org',
    },
  ],
  sources: [],
  risk_factors: ['Truncated chart axis', 'No source or date on the image', 'Sensational headline'],
  reasoning: [
    'The visual scale does not match the numeric change.',
    'No source, date, or methodology is shown on the screenshot.',
  ],
  score_breakdown: {
    evidence_quality: 42,
    source_reliability: 35,
    claim_consistency: 40,
    context_completeness: 28,
  },
  image_analysis: {
    ocr_text: 'PRICES UP 300%!! Share before they delete this!',
    detected_claims: ['Prices have risen 300%.'],
    context_analysis:
      'Sample analysis: the chart axis is truncated and no source or date is visible, so the image cannot be verified as presented.',
    potential_risk: 'High shareability with exaggerated visual framing.',
    confidence: 84,
  },
  article: null,
  recommendation: 'Check the original statistics release before sharing; ask for the full chart with a zero baseline.',
  demo: true,
  evidence_configured: true,
};
DEMO_MISLEADING.sources = DEMO_MISLEADING.evidence;

export const DEMO_RESULTS: VerificationResult[] = [DEMO_FALSE, DEMO_TRUE, DEMO_MISLEADING];

/** Pick a demo result that matches the requested input type. */
export function demoForInput(inputType: string, seedText = ''): VerificationResult {
  const lower = seedText.toLowerCase();
  let base = DEMO_FALSE;
  if (inputType === 'image') base = DEMO_MISLEADING;
  else if (lower.includes('boil') || lower.includes('100')) base = DEMO_TRUE;
  else if (inputType === 'url') base = DEMO_MISLEADING;
  // Fresh id/timestamp so demo history entries stay distinct.
  return {
    ...base,
    id: `${base.id}-${Date.now()}`,
    created_at: new Date().toISOString(),
    input_type: inputType,
    demo: true,
    article:
      inputType === 'url'
        ? {
            title: base.title,
            publisher: 'Demo Publisher',
            domain: 'example.com',
            author: null,
            published_at: daysAgo(1),
            length: 1240,
            claims_detected: base.claims.length,
          }
        : base.article,
  };
}

export const DEMO_STATS: IntelligenceStats = {
  total: 1284,
  true_count: 412,
  false_count: 386,
  misleading_count: 231,
  partially_true_count: 148,
  unverified_count: 107,
  average_credibility: 54,
  high_risk_count: 203,
  verdict_distribution: [
    { name: 'TRUE', value: 412 },
    { name: 'FALSE', value: 386 },
    { name: 'MISLEADING', value: 231 },
    { name: 'PARTIALLY_TRUE', value: 148 },
    { name: 'UNVERIFIED', value: 107 },
  ],
  credibility_trend: [
    { date: 'Week 1', score: 48 },
    { date: 'Week 2', score: 51 },
    { date: 'Week 3', score: 49 },
    { date: 'Week 4', score: 55 },
    { date: 'Week 5', score: 53 },
    { date: 'Week 6', score: 57 },
    { date: 'Week 7', score: 54 },
    { date: 'Week 8', score: 58 },
  ],
  risk_categories: [
    { name: 'Health claims', value: 214 },
    { name: 'Political', value: 186 },
    { name: 'Finance scams', value: 132 },
    { name: 'Celebrity hoaxes', value: 88 },
    { name: 'Disaster rumours', value: 64 },
  ],
  source_reliability: [
    { name: 'Official sources', value: 92 },
    { name: 'Major news', value: 78 },
    { name: 'Regional news', value: 64 },
    { name: 'Blogs', value: 41 },
    { name: 'Anonymous social', value: 18 },
  ],
  signals: [
    { name: 'Absolute language (“always”, “never”, “cure”)', count: 342 },
    { name: 'No named source', count: 318 },
    { name: 'Emotional / outrage framing', count: 276 },
    { name: 'Old content reshared as new', count: 154 },
    { name: 'Truncated or manipulated charts', count: 97 },
    { name: 'Impersonated logos or domains', count: 61 },
  ],
};
