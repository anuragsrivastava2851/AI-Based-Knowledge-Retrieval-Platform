/**
 * The only place the app talks to the backend. Components import these functions and never call fetch.
 *
 * Demo data is ON by default. Set VITE_USE_MOCK=false to call the real API at VITE_API_BASE
 * (default http://localhost:8000).
 *
 * In live mode every document domain is stored as "<user id>__<domain>", so each account
 * only sees and searches its own documents and analytics. The prefix is added and removed here
 * and on the backend.
 */
import { mockChat, mockDashboard, mockDocuments, mockEvaluation, mockGaps, mockUnanswered } from "./mockData";
import { ownerId, scopeDomain, unscopeDomain } from "./owner";
import type {
  AnalyticsFilters,
  ChatRequest,
  ChatResponse,
  DashboardResponse,
  DocumentItem,
  EvaluationResponse,
  KnowledgeGap,
  UnansweredQuery,
} from "./types";

const env = import.meta.env as Record<string, string | undefined>;

export const USE_MOCK = env["VITE_USE_MOCK"] !== "false";
const API_BASE = (env["VITE_API_BASE"] ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function mockDelay<T>(value: T): Promise<T> {
  const ms = 400 + Math.random() * 500;
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new ApiError(res.status, detail || `Request failed with status ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

function toQuery(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

// Documents added or removed in demo mode live here until the page is reloaded.
let demoDocuments: DocumentItem[] = [...mockDocuments];

/** POST /api/chat. Searches only the logged-in user's documents. */
export async function chat(body: ChatRequest): Promise<ChatResponse> {
  if (USE_MOCK) return mockDelay(mockChat(body));

  const typed = (body.domain ?? "").trim().toLowerCase();
  let domain: string;
  if (typed) {
    domain = scopeDomain(typed);
  } else {
    const mine = await listDocuments();
    const names = [...new Set(mine.map((d) => d.domain))].sort();
    if (names.length === 0) {
      domain = scopeDomain("none"); // this account has no documents yet
    } else if (names.length === 1) {
      domain = scopeDomain(names[0]);
    } else {
      return {
        session_id: body.session_id ?? "",
        status: "clarification",
        answer: null,
        clarification_question: `Which domain should I search? You have: ${names.join(", ")}. Type one in the Domain box above, then ask again.`,
        transparency: null,
      };
    }
  }
  return request<ChatResponse>("/api/chat", json("POST", { ...body, domain }));
}

/** POST /api/chat/{session_id}/reset (204) */
export function resetChat(session_id: string): Promise<void> {
  if (USE_MOCK) return mockDelay(undefined);
  return request<void>(`/api/chat/${encodeURIComponent(session_id)}/reset`, { method: "POST" });
}

/** POST /api/documents/upload (multipart: file, domain) */
export async function uploadDocument(file: File, domain: string): Promise<DocumentItem> {
  if (USE_MOCK) {
    const item: DocumentItem = {
      document_id: `doc-${Date.now().toString(36)}`,
      filename: file.name,
      file_type: file.name.split(".").pop()?.toLowerCase() ?? "txt",
      domain,
      num_chunks: Math.max(1, Math.round(file.size / 1800)),
      uploaded_at: new Date().toISOString(),
    };
    demoDocuments = [item, ...demoDocuments];
    return mockDelay(item);
  }
  const form = new FormData();
  form.append("file", file);
  form.append("domain", scopeDomain(domain.trim().toLowerCase()));
  const saved = await request<DocumentItem>("/api/documents/upload", { method: "POST", body: form });
  return { ...saved, domain: unscopeDomain(saved.domain) };
}

/** GET /api/documents. Returns only the logged-in user's documents. */
export async function listDocuments(domain?: string): Promise<DocumentItem[]> {
  if (USE_MOCK) {
    return mockDelay(domain ? demoDocuments.filter((d) => d.domain === domain) : demoDocuments);
  }
  const items = await request<DocumentItem[]>(
    `/api/documents${toQuery({ owner: ownerId(), domain: domain ? scopeDomain(domain) : undefined })}`,
  );
  return items.map((d) => ({ ...d, domain: unscopeDomain(d.domain) }));
}

/** DELETE /api/documents/{id} */
export function deleteDocument(id: string): Promise<void> {
  if (USE_MOCK) {
    demoDocuments = demoDocuments.filter((d) => d.document_id !== id);
    return mockDelay(undefined);
  }
  return request<void>(`/api/documents/${encodeURIComponent(id)}`, { method: "DELETE" });
}

const inConfidence = (value: number, f: AnalyticsFilters) =>
  (f.min_conf === undefined || value >= f.min_conf) && (f.max_conf === undefined || value <= f.max_conf);

function demoGaps(f: AnalyticsFilters): KnowledgeGap[] {
  return mockGaps.filter(
    (g) => (!f.domain || g.domains.includes(f.domain)) && inConfidence(g.avg_confidence, f),
  );
}

/** Demo only: narrows the sample dashboard so the filters visibly do something. The numbers are estimates. */
function demoDashboard(f: AnalyticsFilters): DashboardResponse {
  const s = mockDashboard.summary;
  const share = (count: number | undefined) => (s.total_queries ? (count ?? 0) / s.total_queries : 0);
  const trend = mockDashboard.confidence_trend.filter(
    (p) => (!f.since || p.date >= f.since) && (!f.until || p.date <= f.until) && inConfidence(p.avg_confidence, f),
  );
  const rDomain = f.domain ? share(s.by_domain[f.domain]) : 1;
  const rType = f.query_type ? share(s.by_query_type[f.query_type]) : 1;
  const rDate = trend.length / (mockDashboard.confidence_trend.length || 1);
  const rStatus = f.status ? share(s[f.status]) : 1;
  const base = rDomain * rType * rDate;
  const byStatus = (status: "answered" | "no_answer" | "clarification") =>
    !f.status || f.status === status ? Math.round(s[status] * base) : 0;
  const answered = byStatus("answered");
  const no_answer = byStatus("no_answer");
  const clarification = byStatus("clarification");
  const scaled = (record: Record<string, number>, only: string | undefined, ratio: number) =>
    Object.fromEntries(
      Object.entries(record)
        .filter(([key]) => !only || key === only)
        .map(([key, value]) => [key, Math.round(value * ratio)]),
    );
  return {
    summary: {
      total_queries: answered + no_answer + clarification,
      answered,
      no_answer,
      clarification,
      low_confidence: Math.round(s.low_confidence * base * rStatus),
      avg_confidence: trend.length
        ? Number((trend.reduce((sum, p) => sum + p.avg_confidence, 0) / trend.length).toFixed(2))
        : 0,
      avg_latency_ms: trend.length ? s.avg_latency_ms : 0,
      by_domain: scaled(s.by_domain, f.domain, rType * rDate * rStatus),
      by_query_type: scaled(s.by_query_type, f.query_type, rDomain * rDate * rStatus),
    },
    themes: mockDashboard.themes,
    frequent_questions: mockDashboard.frequent_questions.filter(
      (q) => (!f.domain || q.domain === f.domain) && inConfidence(q.avg_confidence, f),
    ),
    knowledge_gaps: demoGaps(f),
    confidence_trend: trend,
  };
}

/** Live mode: analytics are limited to the logged-in account. */
const live = (filters: AnalyticsFilters) => toQuery({ owner: ownerId(), ...filters });

/** GET /api/analytics/dashboard */
export function getDashboard(filters: AnalyticsFilters = {}): Promise<DashboardResponse> {
  if (USE_MOCK) return mockDelay(demoDashboard(filters));
  return request<DashboardResponse>(`/api/analytics/dashboard${live(filters)}`);
}

/** GET /api/analytics/unanswered */
export function getUnanswered(filters: AnalyticsFilters = {}): Promise<UnansweredQuery[]> {
  if (USE_MOCK) {
    const rows = mockUnanswered.filter(
      (q) =>
        (!filters.domain || q.domain === filters.domain) &&
        (!filters.query_type || q.query_type === filters.query_type) &&
        (!filters.status || q.status === filters.status) &&
        (!filters.since || q.asked_at.slice(0, 10) >= filters.since) &&
        (!filters.until || q.asked_at.slice(0, 10) <= filters.until) &&
        (filters.min_conf === undefined || q.confidence_score >= filters.min_conf) &&
        (filters.max_conf === undefined || q.confidence_score <= filters.max_conf),
    );
    return mockDelay(rows);
  }
  return request<UnansweredQuery[]>(`/api/analytics/unanswered${live(filters)}`);
}

/** GET /api/analytics/gaps */
export function getGaps(filters: AnalyticsFilters = {}): Promise<KnowledgeGap[]> {
  if (USE_MOCK) return mockDelay(demoGaps(filters));
  return request<KnowledgeGap[]>(`/api/analytics/gaps${live(filters)}`);
}

/** DELETE /api/analytics. Removes this account's logged questions only. */
export async function clearAnalytics(): Promise<void> {
  if (USE_MOCK) return mockDelay(undefined);
  await request<{ deleted: number }>(`/api/analytics${toQuery({ owner: ownerId() })}`, { method: "DELETE" });
}

/** GET /api/evaluation/summary (falls back to sample data if the backend has no results yet) */
export async function getEvaluation(): Promise<EvaluationResponse> {
  if (USE_MOCK) return mockDelay(mockEvaluation);
  try {
    return await request<EvaluationResponse>("/api/evaluation/summary");
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 500)) return mockEvaluation;
    throw err;
  }
}