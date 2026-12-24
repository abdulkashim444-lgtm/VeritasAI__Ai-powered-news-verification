export type Verdict = 'TRUE' | 'FALSE' | 'MISLEADING' | 'PARTIALLY_TRUE' | 'UNVERIFIED';
export type InputType = 'url' | 'text' | 'image' | string;
export type Stance = 'supports' | 'contradicts' | 'neutral' | string;
export type View = 'landing' | 'verify' | 'history' | 'intelligence' | 'about' | 'settings' | 'admin';

export interface EvidenceSource {
  title: string;
  domain: string;
  source_type: string;
  published_at: string | null;
  stance: Stance;
  reliability: number;
  url: string;
}

export interface Claim {
  claim: string;
  verdict: Verdict;
  confidence: number;
  evidence: string;
  supporting_sources: string[];
  contradicting_sources: string[];
  explanation: string;
}

export interface ScoreBreakdown {
  evidence_quality: number;
  source_reliability: number;
  claim_consistency: number;
  context_completeness: number;
}

export interface ImageAnalysis {
  ocr_text: string;
  detected_claims: string[];
  context_analysis: string;
  potential_risk: string;
  confidence: number;
}

export interface ArticleMeta {
  title: string;
  publisher: string;
  domain: string;
  author: string | null;
  published_at: string | null;
  length: number;
  claims_detected: number;
}

export interface VerificationResult {
  id: string;
  created_at: string;
  input_type: InputType;
  title: string;
  verdict: Verdict;
  confidence: number;
  credibility_score: number;
  summary: string;
  claims: Claim[];
  evidence: EvidenceSource[];
  sources: EvidenceSource[];
  risk_factors: string[];
  reasoning: string[];
  score_breakdown: ScoreBreakdown;
  image_analysis: ImageAnalysis | null;
  article: ArticleMeta | null;
  recommendation: string;
  demo: boolean;
  evidence_configured: boolean;
  cached?: boolean;
  cached_at?: string | null;
}

export interface HistoryItem {
  id: string;
  created_at: string;
  input_type: InputType;
  title: string;
  verdict: Verdict;
  confidence: number;
  credibility_score: number;
}

export interface HistoryResponse {
  items: HistoryItem[];
}

export interface NameValue {
  name: string;
  value: number;
}

export interface IntelligenceStats {
  total: number;
  true_count: number;
  false_count: number;
  misleading_count: number;
  partially_true_count: number;
  unverified_count: number;
  average_credibility: number;
  high_risk_count: number;
  verdict_distribution: NameValue[];
  credibility_trend: Array<{ date: string; score: number }>;
  risk_categories: NameValue[];
  source_reliability: NameValue[];
  signals: Array<{ name: string; count: number }>;
}

export interface HealthStatus {
  status: string;
  gemini_configured: boolean;
  database_configured: boolean;
  demo_mode: boolean;
}
