import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, BarChart3, ClipboardCheck, Crosshair, ListChecks, Loader2, Minus, Play, RefreshCw, ShieldCheck, Target, type LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { Badge, CardHeader, EmptyState, FadeUp, grid12, PageHeader, pageWrap, ProgressRing, stickyHead, tableRow, TrendPill, type Tone } from "@/components/app/parts";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getEvaluation } from "@/lib/api";
import { getEvaluationStatus, startEvaluation } from "@/lib/evaluationRun";
import type { EvaluationComparison } from "@/lib/types";
import { cn } from "@/lib/utils";

const icons: LucideIcon[] = [ShieldCheck, Target, Crosshair, ListChecks];
const tones: Tone[] = ["lavender", "sky", "mint", "peach"];
const axis = { fontSize: 12, fill: "var(--muted-foreground)" };
const STATUS_KEY = ["evaluation", "status"] as const;

function show(value: number, unit: EvaluationComparison["unit"]) {
  if (unit === "percent") return `${Math.round(value * 100)}%`;
  if (unit === "ms") return value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${Math.round(value)} ms`;
  return String(value);
}

/** Never throws on a missing or malformed date. */
function formatDate(value: string | undefined) {
  if (!value) return "not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "not recorded" : format(date, "d MMM yyyy");
}

function Change({ row }: { row: EvaluationComparison }) {
  const diff = row.after - row.before;
  if (diff === 0) {
    return (
      <Badge tone="gray">
        <Minus className="size-3.5" aria-hidden="true" />
        No change
      </Badge>
    );
  }
  const good = diff > 0 === row.higher_is_better;
  const Icon = diff > 0 ? ArrowUpRight : ArrowDownRight;
  const amount = row.unit === "percent" ? `${Math.abs(Math.round(diff * 100))} pts` : show(Math.abs(diff), row.unit);
  return (
    <Badge tone={good ? "green" : "red"}>
      <Icon className="size-3.5" aria-hidden="true" />
      {amount} {good ? "better" : "worse"}
    </Badge>
  );
}

export function EvaluationPage() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, isFetching, refetch } = useQuery({ queryKey: ["evaluation"], queryFn: () => getEvaluation() });

  // Progress of a run started from this page (polls every 3 s while it is running).
  const runStatus = useQuery({
    queryKey: STATUS_KEY,
    queryFn: getEvaluationStatus,
    refetchInterval: (query) => (query.state.data?.status === "running" ? 3000 : false),
  });
  const runState = runStatus.data;
  const running = runState?.status === "running";

  const start = useMutation({
    mutationFn: startEvaluation,
    onSuccess: (state) => queryClient.setQueryData(STATUS_KEY, state),
    onError: () => toast.error("Couldn't start the evaluation. Check that the backend is running."),
  });

  // When a run ends, load the new results and say so.
  const previous = useRef<string | undefined>(undefined);
  useEffect(() => {
    const now = runState?.status;
    if (previous.current === "running" && now && now !== "running") {
      void refetch();
      if (now === "done") toast.success("Evaluation finished. The scores are updated.");
      else toast.error("The evaluation stopped with an error.");
    }
    previous.current = now;
  }, [runState?.status, refetch]);

  const metrics = data?.metrics ?? [];
  const comparisons = data?.comparisons ?? [];
  const chart = (data?.by_domain ?? []).map((d) => ({ name: d.domain, before: Math.round(d.before * 100), after: Math.round(d.after * 100) }));
  const hasResults = metrics.length > 0 || comparisons.length > 0 || chart.length > 0;

  const runButton = (
    <button type="button" onClick={() => start.mutate()} disabled={running || start.isPending} className="btn-violet h-11 px-5 text-sm">
      {running || start.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
      {running ? "Running…" : "Run evaluation"}
    </button>
  );

  return (
    <div className={pageWrap}>
      <PageHeader
        title="How good are the"
        word="answers"
        text="Scores from a fixed set of test questions, compared with the previous run so you can see what improved."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {runButton}
            <button type="button" onClick={() => void refetch()} disabled={isFetching} className="btn-outline h-11 px-5 text-sm">
              <RefreshCw className={cn("size-4", isFetching && "animate-spin")} aria-hidden="true" />
              Refresh results
            </button>
          </div>
        }
      />

      {running && (
        <FadeUp className="card-app flex items-start gap-3 p-5">
          <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-bold">Evaluation is running{runState?.label ? ` (${runState.label} run)` : ""}</p>
            <p className="text-sm text-muted-foreground">
              This can take several minutes. You can leave this page. The results appear here when it finishes.
            </p>
            {runState && runState.log.length > 0 && (
              <p className="mt-2 truncate text-xs text-muted-foreground" aria-live="polite">
                {runState.log[runState.log.length - 1]}
              </p>
            )}
          </div>
        </FadeUp>
      )}

      {runState?.status === "error" && (
        <div role="alert" className="card-app p-5">
          <p className="flex items-center gap-2 text-sm font-bold text-danger">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            {runState.message || "The evaluation stopped with an error."}
          </p>
          {runState.log.length > 0 && (
            <pre className="mt-3 max-h-56 overflow-auto rounded-xl bg-muted p-3 text-xs whitespace-pre-wrap text-muted-foreground">
              {runState.log.join("\n")}
            </pre>
          )}
        </div>
      )}

      {isError ? (
        <div className="card-flat">
          <EmptyState
            icon={ClipboardCheck}
            title="The results could not be loaded"
            text="Check that the backend is running, then try again."
            action={
              <button type="button" onClick={() => void refetch()} className="btn-outline h-10 px-4 text-sm">
                Try again
              </button>
            }
          />
        </div>
      ) : !isPending && !hasResults ? (
        <div className="card-flat">
          <EmptyState
            icon={ClipboardCheck}
            title="No evaluation results yet"
            text="Press Run evaluation to test the answers. It takes a few minutes."
            action={runButton}
          />
        </div>
      ) : (
        <>
          <section aria-label="Quality scores" className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {isPending
              ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)
              : metrics.map((m, i) => (
                  <FadeUp key={m.key} delay={0.04 * Math.min(i, 8)} className="card-app flex flex-col p-5">
                    <CardHeader icon={icons[i % icons.length] ?? ShieldCheck} tone={tones[i % tones.length] ?? "lavender"} title={m.name} text={m.description} />
                    <div className="mt-5 flex items-center justify-between gap-3">
                      <ProgressRing value={m.score} label={m.name} />
                      <div className="text-right">
                        {m.previous > 0 ? (
                          <>
                            <TrendPill change={(m.score - m.previous) / m.previous} />
                            <p className="mt-1.5 text-xs text-muted-foreground">was {Math.round(m.previous * 100)}%</p>
                          </>
                        ) : (
                          <p className="text-xs text-muted-foreground">No earlier run</p>
                        )}
                      </div>
                    </div>
                  </FadeUp>
                ))}
          </section>

          <div className={grid12}>
            <FadeUp delay={0.05} className="card-app min-w-0 lg:col-span-7">
              <CardHeader
                className="p-5 sm:p-6"
                icon={ListChecks}
                title="Before and after"
                text={data ? `${data.run.before_label} compared with ${data.run.after_label.toLowerCase()}` : "Loading…"}
                action={data && <Badge tone="violet">{data.run.questions} questions</Badge>}
              />
              {isPending ? (
                <div className="space-y-3 px-5 pb-5 sm:px-6" role="status" aria-label="Loading comparison">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-10 w-full rounded-xl" />
                  ))}
                </div>
              ) : comparisons.length === 0 ? (
                <EmptyState icon={ListChecks} title="Nothing to compare yet" text="Press Run evaluation again after making changes to see the differences." />
              ) : (
                <Table className="min-w-[30rem]" containerClassName="max-h-[26rem] border-t border-app-border">
                  <TableHeader>
                    <TableRow className="border-0 hover:bg-transparent">
                      <TableHead className={cn(stickyHead, "pl-5 sm:pl-6")}>Measure</TableHead>
                      <TableHead className={cn(stickyHead, "text-right")}>{data.run.before_label}</TableHead>
                      <TableHead className={cn(stickyHead, "text-right")}>{data.run.after_label}</TableHead>
                      <TableHead className={cn(stickyHead, "pr-5 text-right sm:pr-6")}>Change</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {comparisons.map((row) => (
                      <TableRow key={row.name} className={tableRow}>
                        <TableCell className="py-3 pl-5 font-semibold sm:pl-6">{row.name}</TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">{show(row.before, row.unit)}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">{show(row.after, row.unit)}</TableCell>
                        <TableCell className="pr-5 text-right sm:pr-6">
                          <Change row={row} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </FadeUp>

            <FadeUp delay={0.1} className="card-app flex min-w-0 flex-col lg:col-span-5">
              <CardHeader
                className="p-5 sm:p-6"
                icon={BarChart3}
                tone="sky"
                title="Correct answers by domain"
                text={data ? `Last run ${formatDate(data.run.evaluated_at)}` : "Loading…"}
              />
              {isPending ? (
                <div className="px-5 pb-5 sm:px-6" role="status" aria-label="Loading chart">
                  <Skeleton className="h-64 w-full rounded-xl" />
                </div>
              ) : chart.length === 0 ? (
                <EmptyState icon={BarChart3} title="No domain results" text="Domain scores appear once the evaluation has run." />
              ) : (
                <div className="h-72 w-full flex-1 px-2 pb-4 sm:px-4" role="img" aria-label="Bar chart of correct answers by domain, before and after">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barGap={6}>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 6" vertical={false} />
                      <XAxis dataKey="name" tick={axis} tickLine={false} axisLine={false} />
                      <YAxis domain={[0, 100]} unit="%" tick={axis} tickLine={false} axisLine={false} />
                      <Tooltip
                        cursor={{ fill: "var(--tint-lavender)" }}
                        contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", background: "var(--card)", boxShadow: "var(--elev-soft)", fontSize: 13 }}
                      />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="before" name={data?.run.before_label ?? "Before"} unit="%" fill="var(--brand-cyan)" radius={[8, 8, 0, 0]} maxBarSize={36} />
                      <Bar dataKey="after" name={data?.run.after_label ?? "After"} unit="%" fill="var(--brand-violet)" radius={[8, 8, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </FadeUp>
          </div>
        </>
      )}
    </div>
  );
}