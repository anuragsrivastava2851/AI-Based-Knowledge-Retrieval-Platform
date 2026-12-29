/** Types for every request and response in the backend contract. */

export type ChatStatus = "answered" | "no_answer" | "clarification";
export type ConfidenceLevel = "high" | "medium" | "low" | "none";
export type InputMode = "text" | "voice";

export interface ChatRequest {
  session_id: string | null;
  message: string;
  domain: string | null;
  input_mode: InputMode;
}

export interface Source {
  chunk_id: string;
  doc_name: string;
  page: number | null;
  score: number;
  text: string;
  citation: string;
  used_in_answer: boolean;
  metadata: Record<string, unknown>;
}

export interface Transparency {
  query_type: string;
  resolved_query: string;
  sub_queries: string[];
  confidence_score: number;
  confidence_level: ConfidenceLevel;
  sources: Source[];
  note: string | null;
  latency_ms: number;
}

export interface ChatResponse {
  session_id: string;
  status: ChatStatus;
  answer: string | null;
  clarification_question: string | null;
  transparency: Transparency | null;
}

export interface DocumentItem {
  document_id: string;
  filename: string;
  file_type: string;
  domain: string;
  num_chunks: number;
  uploaded_at: string;
}

export interface AnalyticsFilters {
  domain?: string;
  status?: ChatStatus;
  query_type?: string;
  since?: string;
  until?: string;
  min_conf?: number;
  max_conf?: number;
}

export interface AnalyticsSummary {
  total_queries: number;
  answered: number;
  no_answer: number;
  clarification: number;
  low_confidence: number;
  avg_confidence: number;
  avg_latency_ms: number;
  by_domain: Record<string, number>;
  by_query_type: Record<string, number>;
  /** Sent by the live backend only. */
  clarification_rate?: number;
  by_input_mode?: Record<string, number>;
}

export interface Theme {
  theme: string;
  count: number;
}

export interface FrequentQuestion {
  question: string;
  count: number;
  domain: string;
  avg_confidence: number;
}

export interface KnowledgeGap {
  topic: string;
  occurrences: number;
  avg_confidence: number;
  domains: string[];
  /** Documents that came closest to answering. */
  documents: string[];
  recommendation: string;
}

export interface ConfidencePoint {
  date: string;
  avg_confidence: number;
  queries: number;
  /** Optional per-day breakdown; when present it drives the small trend lines on the metric cards. */
  answered?: number;
  no_answer?: number;
  clarification?: number;
  low_confidence?: number;
  avg_latency_ms?: number;
}

export interface DashboardResponse {
  summary: AnalyticsSummary;
  themes: Theme[];
  frequent_questions: FrequentQuestion[];
  knowledge_gaps: KnowledgeGap[];
  confidence_trend: ConfidencePoint[];
}

export interface UnansweredQuery {
  query_id: string;
  query: string;
  domain: string;
  query_type: string;
  status: ChatStatus;
  confidence_score: number;
  asked_at: string;
}

export interface EvaluationMetric {
  key: string;
  name: string;
  description: string;
  /** 0 to 1 */
  score: number;
  /** Score of the previous run, 0 to 1 */
  previous: number;
}

export interface EvaluationComparison {
  name: string;
  before: number;
  after: number;
  unit: "percent" | "ms" | "count";
  higher_is_better: boolean;
}

export interface EvaluationResponse {
  run: { dataset: string; questions: number; evaluated_at: string; before_label: string; after_label: string };
  metrics: EvaluationMetric[];
  comparisons: EvaluationComparison[];
  by_domain: { domain: string; before: number; after: number }[];
}