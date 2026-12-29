/** Starts the evaluation on the backend and reports its progress. */
const env = import.meta.env as Record<string, string | undefined>;
const USE_MOCK = env["VITE_USE_MOCK"] !== "false";
const API_BASE = (env["VITE_API_BASE"] ?? "http://localhost:8000").replace(/\/$/, "");

export interface EvaluationRunStatus {
  status: "idle" | "running" | "done" | "error";
  label: string | null;
  message: string;
  started_at: string | null;
  finished_at: string | null;
  log: string[];
}

const idle: EvaluationRunStatus = { status: "idle", label: null, message: "", started_at: null, finished_at: null, log: [] };

async function call(path: string, method: "GET" | "POST"): Promise<EvaluationRunStatus> {
  const res = await fetch(`${API_BASE}${path}`, { method });
  if (!res.ok) throw new Error(`Request failed with status ${res.status}`);
  return (await res.json()) as EvaluationRunStatus;
}

export function getEvaluationStatus(): Promise<EvaluationRunStatus> {
  return USE_MOCK ? Promise.resolve(idle) : call("/api/evaluation/status", "GET");
}

export function startEvaluation(): Promise<EvaluationRunStatus> {
  return USE_MOCK ? Promise.resolve(idle) : call("/api/evaluation/run", "POST");
}