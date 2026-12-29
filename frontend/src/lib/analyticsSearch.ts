import type { AnalyticsFilters, ChatStatus } from "./types";

export const CHAT_STATUSES: ChatStatus[] = ["answered", "no_answer", "clarification"];

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Reads the analytics filters from the URL, dropping anything missing or malformed. */
export function parseAnalyticsSearch(search: Record<string, unknown>): AnalyticsFilters {
  const out: AnalyticsFilters = {};
  const text = (key: string) => {
    const value = search[key];
    return typeof value === "string" && value ? value : undefined;
  };
  const date = (key: string) => {
    const value = text(key);
    return value && DATE_ONLY.test(value) && !Number.isNaN(Date.parse(value)) ? value : undefined;
  };
  const fraction = (key: string) => {
    const raw = search[key];
    if (raw === undefined || raw === null || raw === "") return undefined;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : undefined;
  };

  const domain = text("domain");
  if (domain) out.domain = domain.trim().toLowerCase();
  const status = text("status");
  const known = CHAT_STATUSES.find((s) => s === status);
  if (known) out.status = known;
  const queryType = text("query_type");
  if (queryType) out.query_type = queryType;
  const since = date("since");
  if (since) out.since = since;
  const until = date("until");
  if (until) out.until = until;
  const min = fraction("min_conf");
  if (min !== undefined && min > 0) out.min_conf = min;
  const max = fraction("max_conf");
  if (max !== undefined && max < 1) out.max_conf = max;
  return out;
}