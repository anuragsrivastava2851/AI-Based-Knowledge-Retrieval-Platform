import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, ChevronDown, FileText, Gauge, Timer } from "lucide-react";
import { useId, useState } from "react";

import type { ConfidenceLevel, Transparency } from "@/lib/types";
import { cn } from "@/lib/utils";

const levels: Record<ConfidenceLevel, { label: string; className: string }> = {
  high: { label: "High confidence", className: "bg-success-soft text-success" },
  medium: { label: "Medium confidence", className: "bg-warning-soft text-warning" },
  low: { label: "Low confidence", className: "bg-danger-soft text-danger" },
  none: { label: "No confidence", className: "bg-muted text-muted-foreground" },
};

const chip =
  "inline-flex items-center gap-1.5 rounded-full border border-app-border bg-card px-2.5 py-1 text-xs font-semibold text-muted-foreground";

/** "multi_part" -> "multi-part" */
const typeLabel = (type: string) => type.replace(/_/g, "-");

/** 850 -> "850 ms", 5234 -> "5.2 s" */
const formatLatency = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`);

export function TransparencyPanel({ data }: { data: Transparency }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const level = levels[data.confidence_level] ?? levels.none;

  return (
    <div className="mt-4 space-y-3 border-t border-app-border pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", level.className)}>
          <Gauge className="size-3.5" aria-hidden="true" />
          {level.label} · {data.confidence_score.toFixed(2)}
        </span>
        <span className={chip}>{typeLabel(data.query_type)}</span>
        <span className={chip}>
          <Timer className="size-3.5" aria-hidden="true" />
          {formatLatency(data.latency_ms)}
        </span>
      </div>

      <p className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">Understood as:</span> {data.resolved_query}
      </p>

      {data.sub_queries.length > 1 && (
        <div className="text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">Split into:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {data.sub_queries.map((q, i) => (
              <li key={`${i}-${q}`}>{q}</li>
            ))}
          </ul>
        </div>
      )}

      {data.note && (
        <p role="note" className="flex gap-2 rounded-xl bg-danger-soft p-3 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {data.note}
        </p>
      )}

      <div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          className="inline-flex items-center gap-1.5 rounded-lg py-1 text-sm font-semibold text-primary"
        >
          <FileText className="size-4" aria-hidden="true" />
          Sources and evidence ({data.sources.length})
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
        </button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              id={panelId}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="overflow-hidden"
            >
              {data.sources.length === 0 ? (
                <p className="pt-3 text-sm text-muted-foreground">No matching passages were found.</p>
              ) : (
                <ul className="space-y-3 pt-3">
                  {data.sources.map((s) => (
                    <li
                      key={s.chunk_id}
                      className={cn(
                        "rounded-xl border p-4",
                        s.used_in_answer ? "border-app-violet bg-app-violet-soft/60" : "border-app-border bg-card",
                      )}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="min-w-0 text-sm font-bold break-words">{s.citation}</p>
                        {s.used_in_answer && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-gradient px-2.5 py-0.5 text-xs font-bold text-primary-foreground">
                            <CheckCircle2 className="size-3.5" aria-hidden="true" />
                            Used in answer
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs break-all text-muted-foreground">
                        {s.doc_name}
                        {s.page !== null && ` · Page ${s.page}`} · {s.chunk_id}
                      </p>
                      <div className="mt-3 flex items-center gap-3">
                        <div
                          className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
                          role="progressbar"
                          aria-label={`Relevance of ${s.citation}`}
                          aria-valuenow={Math.round(s.score * 100)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div className="h-full rounded-full bg-violet-gradient" style={{ width: `${Math.round(s.score * 100)}%` }} />
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                          Relevance {s.score.toFixed(2)}
                        </span>
                      </div>
                      <p className="mt-3 rounded-lg bg-muted p-3 text-sm leading-relaxed text-muted-foreground">
                        {s.text}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}