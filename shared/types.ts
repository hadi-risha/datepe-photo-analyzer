// API contract shared by server and client (type-only, no runtime code).

export type FactorId =
  | 'face'
  | 'expression'
  | 'lighting'
  | 'sharpness'
  | 'composition'
  | 'authenticity'
  | 'personality'
  | 'background';

export type Verdict = 'suitable' | 'needs_work' | 'not_suitable';
export type FactorStatus = 'strong' | 'ok' | 'weak';
export type Confidence = 'high' | 'medium' | 'low';

export interface FactorResult {
  id: FactorId;
  label: string;
  /** Points this factor can contribute (all factors sum to 10). */
  maxPoints: number;
  /** Points actually earned. */
  points: number;
  /** 0..1 quality value after combining AI observation + measurements. */
  value: number;
  status: FactorStatus;
  /** Deterministic, rubric-based sentence describing the finding. */
  finding: string;
  /** Short sentence the vision model wrote about this photo (guarded), if any. */
  evidence?: string;
}

export interface Cap {
  id: string;
  label: string;
  maxScore: number;
  reason: string;
}

export interface SafetyFlag {
  id: string;
  severity: 'block' | 'warn';
  label: string;
  message: string;
}

export interface Improvement {
  id: string;
  factor: FactorId;
  title: string;
  detail: string;
  /** Estimated gain in rating points if this is done well (re-scored by the rules). */
  gain: number;
  priority: 'high' | 'medium' | 'low';
}

export interface CrossCheck {
  id: string;
  message: string;
}

export interface PhotoMetrics {
  format: string;
  width: number;
  height: number;
  megapixels: number;
  aspectRatio: number;
  fileSizeKB: number;
  /** 0..1 edge-detail score measured on the central region. */
  sharpness: number;
  /** 0..1 exposure score from histogram (not skin-tone dependent). */
  exposure: number;
  meanLuma: number;
  clippedHighlights: number;
  clippedShadows: number;
}

export interface PhotoReport {
  id: string;
  /** Position of the photo in the upload (0-based), so the UI can match it to the local preview. */
  index: number;
  fileName: string;
  /** Exact weighted score, 0..10, one decimal. */
  score: number;
  /** Headline rating, rounded to a whole number. */
  rating: number;
  verdict: Verdict;
  headline: string;
  summary: string;
  confidence: Confidence;
  factors: FactorResult[];
  strengths: string[];
  weaknesses: string[];
  caps: Cap[];
  safety: SafetyFlag[];
  improvements: Improvement[];
  /** Estimated score if the top improvements are done well. */
  projectedScore: number;
  /** Where the AI output was corrected or overruled by measurements. */
  checks: CrossCheck[];
  metrics: PhotoMetrics;
}

export interface ComparisonItem {
  id: string;
  rank: number;
  score: number;
  reason: string;
}

export interface Comparison {
  order: ComparisonItem[];
  recommendation: string;
}

export interface FileError {
  fileName: string;
  message: string;
}

export interface AnalyzeResponse {
  reports: PhotoReport[];
  comparison?: Comparison;
  errors: FileError[];
  meta: { provider: string; model: string; durationMs: number; rubricVersion: string };
}

export interface RubricInfo {
  version: string;
  factors: { id: FactorId; label: string; maxPoints: number; description: string }[];
  caps: { label: string; maxScore: number; reason: string }[];
  fairness: string[];
}

export interface ApiError {
  error: { code: string; message: string };
}
