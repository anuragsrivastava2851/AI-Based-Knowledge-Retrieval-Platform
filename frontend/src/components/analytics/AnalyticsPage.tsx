import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { format } from "date-fns";
import { BarChart3, CheckCircle2, HelpCircle, Inbox, LineChart as LineIcon, RotateCcw, SearchX, Timer, Trash2, type LucideIcon } from "lucide-react";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { DomainPill, EmptyState, FadeUp, PageIntro, pageWrap, percent } from "@/components/app/parts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CHAT_STATUSES } from "@/lib/analyticsSearch";
import { clearAnalytics, getDashboard, getGaps, getUnanswered, listDocuments } from "@/lib/api";
import type { AnalyticsFilters } from "@/lib/types";
import { cn } from "@/lib/utils";

const route = getRouteApi("/app/analytics");
const ALL = "all";
const REFRESH_MS = 10_000; // reload the numbers while the page is open
const statusLabels: Record<string, string> = { answered: "Answered", no_answer: "No answer", clarification: "Clarification" };
/** "multi_part" -> "Multi-part", "no_answer" -> "No answer" */
const label = (text: string) =>
  text === "multi_part" ? "Multi-part" : text.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** 850 -> "850 ms", 5234 -> "5.2 s" */
const formatLatency = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`);

const axis = { fontSize: 12, fill: "var(--muted-foreground)" };
const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--border)",
  background: "var(--card)",
  boxShadow: "var(--elev-soft)",
  fontSize: 13,
};

function Card({ title, hint, children, className, delay = 0 }: { title: string; hint?: string; children: ReactNode; className?: string; delay?: number }) {
  return (
    <FadeUp delay={delay} className={cn("card-app min-w-0", className)}>
      <div className="p-5 pb-3 sm:px-6">
        <h3 className="text-base font-bold tracking-tight">{title}</h3>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </FadeUp>
  );
}

function Rows({ label: name }: { label: string }) {
  return (
    <div className="space-y-3 px-5 pb-5 sm:px-6" role="status" aria-label={name}>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-9 w-full rounded-xl" />
      ))}
    </div>
  );
}

function FilterSelect({ name, value, options, onChange }: { name: string; value: string | undefined; options: { value: string; label: string }[]; onChange: (value: string | undefined) => void }) {
  return (
    <div className="min-w-0">
      <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{name}</span>
      <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
        <SelectTrigger aria-label={name} className="h-[2.625rem] w-full rounded-xl border-app-border bg-card">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function ConfidenceSlider({ name, value, onCommit }: { name: string; value: number; onCommit: (value: number) => void }) {
  const [live, setLive] = useState(value);
  useEffect(() => setLive(value), [value]);
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex justify-between text-xs font-semibold text-muted-foreground">
        <span>{name}</span>
        <span className="tabular-nums text-foreground">{percent(live)}</span>
      </div>
      <div className="flex h-[2.625rem] items-center">
        <Slider
          aria-label={name}
          min={0}
          max={100}
          step={5}
          value={[Math.round(live * 100)]}
          onValueChange={([v]) => setLive((v ?? 0) / 100)}
          onValueCommit={([v]) => onCommit((v ?? 0) / 100)}
        />
      </div>
    </div>
  );
}

function ChartBox({ loading, empty, name, children }: { loading: boolean; empty: boolean; name: string; children: ReactNode }) {
  if (loading) {
    return (
      <div className="px-5 pb-5 sm:px-6" role="status" aria-label={`Loading ${name}`}>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }
  if (empty) return <EmptyState icon={BarChart3} title="No data for these filters" text="Widen the filters or reset them to see this chart." />;
  return (
    <div className="h-64 w-full px-2 pb-4 sm:px-4" role="img" aria-label={name}>
      {children}
    </div>
  );
}

export function AnalyticsPage() {
  const filters = route.useSearch();
  const navigate = route.useNavigate();
  const queryClient = useQueryClient();
  const sinceId = useId();
  const untilId = useId();
  const [clearing, setClearing] = useState(false);

  const setFilters = (next: AnalyticsFilters) => void navigate({ to: ".", search: next, replace: true });
  function patch<K extends keyof AnalyticsFilters>(key: K, value: AnalyticsFilters[K] | undefined) {
    const next: AnalyticsFilters = { ...filters };
    if (value === undefined || value === "") delete next[key];
    else next[key] = value;
    setFilters(next);
  }

  // Always reload when the page opens, and keep reloading while it stays open.
  const live = { refetchOnMount: "always" as const, refetchInterval: REFRESH_MS };

  const options = useQuery({ queryKey: ["analytics", "options"], queryFn: () => getDashboard(), ...live });
  const documents = useQuery({ queryKey: ["documents"], queryFn: () => listDocuments() });
  const dashboard = useQuery({ queryKey: ["analytics", "dashboard", filters], queryFn: () => getDashboard(filters), placeholderData: keepPreviousData, ...live });
  const unanswered = useQuery({ queryKey: ["analytics", "unanswered", filters], queryFn: () => getUnanswered(filters), placeholderData: keepPreviousData, ...live });
  const gaps = useQuery({ queryKey: ["analytics", "gaps", filters], queryFn: () => getGaps(filters), placeholderData: keepPreviousData, ...live });

  const summary = dashboard.data?.summary;

  const clearAll = async () => {
    if (!window.confirm("Clear analytics? This deletes the logged questions for your account and cannot be undone.")) return;
    setClearing(true);
    try {
      await clearAnalytics();
      await queryClient.invalidateQueries({ queryKey: ["analytics"] });
      toast.success("Analytics cleared.");
    } catch {
      toast.error("Couldn't clear analytics. Check that the backend is running.");
    } finally {
      setClearing(false);
    }
  };

  // Domains come from past queries AND uploaded documents, so the list is useful before any chat is logged.
  const domainOptions = useMemo(() => {
    const names = new Set<string>([
      ...Object.keys(options.data?.summary.by_domain ?? {}),
      ...(documents.data ?? []).map((d) => d.domain),
    ]);
    names.delete("unspecified");
    return [...names].sort().map((d) => ({ value: d, label: d }));
  }, [options.data, documents.data]);

  const typeOptions = Object.keys(options.data?.summary.by_query_type ?? {}).map((t) => ({ value: t, label: label(t) }));
  const byDomain = Object.entries(summary?.by_domain ?? {}).map(([name, queries]) => ({ name, queries }));
  const byType = Object.entries(summary?.by_query_type ?? {}).map(([name, queries]) => ({ name: label(name), queries }));
  // Only the live backend sends this; demo data does not have it.
  const byMode = Object.entries(summary?.by_input_mode ?? {}).map(([name, queries]) => ({ name: label(name), queries }));
  const showModes = byMode.length > 0;
  const trend = (dashboard.data?.confidence_trend ?? []).map((p) => ({
    day: format(new Date(`${p.date}T00:00:00`), "d MMM"),
    confidence: Math.round(p.avg_confidence * 100),
    queries: p.queries,
  }));
  const hasQueries = (summary?.total_queries ?? 0) > 0;
  const active = Object.keys(filters).length > 0;
  const nothingLogged = !dashboard.isPending && !dashboard.isError && !hasQueries && !active;

  const clarificationRate =
    summary?.clarification_rate ?? (summary && summary.total_queries ? summary.clarification / summary.total_queries : 0);

  const metrics: { name: string; value: string; icon: LucideIcon }[] = summary
    ? [
        { name: "Total queries", value: summary.total_queries.toLocaleString("en"), icon: Inbox },
        { name: "Answered", value: summary.answered.toLocaleString("en"), icon: CheckCircle2 },
        { name: "No answer", value: summary.no_answer.toLocaleString("en"), icon: SearchX },
        { name: "Clarification rate", value: percent(clarificationRate), icon: HelpCircle },
        { name: "Low confidence", value: summary.low_confidence.toLocaleString("en"), icon: BarChart3 },
        { name: "Avg confidence", value: percent(summary.avg_confidence), icon: LineIcon },
        { name: "Avg latency", value: formatLatency(summary.avg_latency_ms), icon: Timer },
      ]
    : [];

  const sortedGaps = [...(gaps.data ?? [])].sort((a, b) => b.occurrences - a.occurrences);

  return (
    <div className={pageWrap}>
      <PageIntro title="What people ask, and what's" word="missing" text="Track how confident the answers are, which questions come up most and where your documents fall short." />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void clearAll()}
          disabled={clearing || !hasQueries}
          className="btn-outline px-4 py-2 text-sm"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          {clearing ? "Clearing…" : "Clear analytics"}
        </button>
      </div>

      <FadeUp delay={0.05} className="card-app p-5 sm:p-6">
        <form
          aria-label="Analytics filters"
          onSubmit={(e) => e.preventDefault()}
          className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-8"
        >
          <FilterSelect name="Domain" value={filters.domain} options={domainOptions} onChange={(v) => patch("domain", v)} />
          <FilterSelect
            name="Status"
            value={filters.status}
            options={CHAT_STATUSES.map((s) => ({ value: s, label: statusLabels[s] ?? s }))}
            onChange={(v) => patch("status", CHAT_STATUSES.find((s) => s === v))}
          />
          <FilterSelect name="Query type" value={filters.query_type} options={typeOptions} onChange={(v) => patch("query_type", v)} />
          <div className="min-w-0">
            <label htmlFor={sinceId} className="mb-1.5 block text-xs font-semibold text-muted-foreground">
              From
            </label>
            <input id={sinceId} type="date" value={filters.since ?? ""} max={filters.until} onChange={(e) => patch("since", e.target.value)} className="input-app h-[2.625rem]" />
          </div>
          <div className="min-w-0">
            <label htmlFor={untilId} className="mb-1.5 block text-xs font-semibold text-muted-foreground">
              To
            </label>
            <input id={untilId} type="date" value={filters.until ?? ""} min={filters.since} onChange={(e) => patch("until", e.target.value)} className="input-app h-[2.625rem]" />
          </div>
          <ConfidenceSlider
            name="Min confidence"
            value={filters.min_conf ?? 0}
            onCommit={(v) => patch("min_conf", v > 0 ? Math.min(v, filters.max_conf ?? 1) : undefined)}
          />
          <ConfidenceSlider
            name="Max confidence"
            value={filters.max_conf ?? 1}
            onCommit={(v) => patch("max_conf", v < 1 ? Math.max(v, filters.min_conf ?? 0) : undefined)}
          />
          <button type="button" onClick={() => setFilters({})} disabled={!active} className="btn-outline h-[2.625rem] px-4 text-sm">
            <RotateCcw className="size-4" aria-hidden="true" />
            Reset
          </button>
        </form>
      </FadeUp>

      {dashboard.isError && (
        <div className="card-app flex flex-wrap items-center justify-between gap-3 p-5" role="alert">
          <p className="text-sm text-muted-foreground">The analytics could not be loaded. Check that the backend is running.</p>
          <button type="button" onClick={() => void dashboard.refetch()} className="btn-outline h-10 px-4 text-sm">
            Try again
          </button>
        </div>
      )}

      {nothingLogged && (
        <FadeUp className="card-app flex items-start gap-3 p-5" >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-app-violet-soft text-primary">
            <Inbox className="size-4.5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-bold">No questions have been logged yet</p>
            <p className="text-sm text-muted-foreground">
              Ask a few questions on the Chat page and the numbers, charts and knowledge gaps will fill in here.
            </p>
          </div>
        </FadeUp>
      )}

      <section aria-label="Key numbers" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
        {dashboard.isPending
          ? [0, 1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)
          : metrics.map((m, i) => (
              <FadeUp key={m.name} delay={0.03 * i} className="card-app min-w-0 p-4">
                <span className="grid size-9 place-items-center rounded-xl bg-app-violet-soft text-primary">
                  <m.icon className="size-4.5" aria-hidden="true" />
                </span>
                <p className="mt-3 truncate text-2xl font-semibold tracking-tight tabular-nums">{m.value}</p>
                <p className="truncate text-sm text-muted-foreground">{m.name}</p>
              </FadeUp>
            ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Confidence trend" hint="Average confidence (violet) and queries per day (cyan)" className="lg:col-span-2">
          <ChartBox loading={dashboard.isPending} empty={trend.length === 0} name="Line chart of average confidence and queries per day">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 6" vertical={false} />
                <XAxis dataKey="day" tick={axis} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis yAxisId="left" domain={[0, 100]} unit="%" tick={axis} tickLine={false} axisLine={false} />
                <YAxis yAxisId="right" orientation="right" tick={axis} tickLine={false} axisLine={false} width={32} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "var(--border)" }} />
                <Line yAxisId="left" type="monotone" dataKey="confidence" name="Confidence" unit="%" stroke="var(--primary)" strokeWidth={2.5} dot={trend.length < 3} activeDot={{ r: 4 }} />
                <Line yAxisId="right" type="monotone" dataKey="queries" name="Queries" stroke="var(--brand-cyan)" strokeWidth={2} dot={trend.length < 3} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartBox>
        </Card>

        <Card title="Queries by domain" delay={0.05}>
          <ChartBox loading={dashboard.isPending} empty={!hasQueries || byDomain.length === 0} name="Bar chart of queries by domain">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byDomain} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 6" vertical={false} />
                <XAxis dataKey="name" tick={axis} tickLine={false} axisLine={false} />
                <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--tint-lavender)" }} />
                <Bar dataKey="queries" name="Queries" fill="var(--primary)" radius={[8, 8, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </ChartBox>
        </Card>

        <Card title="Queries by query type" delay={0.1}>
          <ChartBox loading={dashboard.isPending} empty={!hasQueries || byType.length === 0} name="Bar chart of queries by query type">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byType} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 6" vertical={false} />
                <XAxis dataKey="name" tick={axis} tickLine={false} axisLine={false} interval={0} />
                <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--tint-sky)" }} />
                <Bar dataKey="queries" name="Queries" fill="var(--brand-cyan)" radius={[8, 8, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </ChartBox>
        </Card>

        {showModes && (
          <Card title="Text vs voice" hint="How questions were asked" delay={0.05}>
            <ChartBox loading={dashboard.isPending} empty={!hasQueries} name="Bar chart of queries by input mode">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byMode} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 6" vertical={false} />
                  <XAxis dataKey="name" tick={axis} tickLine={false} axisLine={false} />
                  <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--tint-lavender)" }} />
                  <Bar dataKey="queries" name="Queries" fill="var(--primary)" radius={[8, 8, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </ChartBox>
          </Card>
        )}

        <Card title="Frequent questions" hint="Similar questions are grouped together" className={showModes ? undefined : "lg:col-span-2"}>
          {dashboard.isPending ? (
            <Rows label="Loading frequent questions" />
          ) : (dashboard.data?.frequent_questions.length ?? 0) === 0 ? (
            <EmptyState icon={Inbox} title="No questions yet" text="Questions people ask repeatedly will be listed here." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5 sm:pl-6">Question</TableHead>
                  <TableHead className="pr-5 text-right sm:pr-6">Count</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dashboard.data?.frequent_questions.map((q, i) => (
                  <TableRow key={`${i}-${q.question}`} className="hover:bg-app-violet-soft/40">
                    <TableCell className="pl-5 font-medium whitespace-normal sm:pl-6">{q.question}</TableCell>
                    <TableCell className="pr-5 text-right font-semibold tabular-nums sm:pr-6">{q.count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        <Card title="Unanswered queries" hint="No answer, or low confidence" className="lg:col-span-2" delay={0.05}>
          {unanswered.isPending ? (
            <Rows label="Loading unanswered queries" />
          ) : unanswered.isError ? (
            <EmptyState icon={SearchX} title="Could not load" text="The unanswered queries could not be loaded. Change a filter to try again." />
          ) : unanswered.data.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="Nothing unanswered" text="Every question matching these filters got an answer." />
          ) : (
            <Table className="min-w-[30rem]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5 sm:pl-6">Query</TableHead>
                  <TableHead>Domain</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Confidence</TableHead>
                  <TableHead className="pr-5 text-right sm:pr-6">Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {unanswered.data.map((q) => (
                  <TableRow key={q.query_id} className="hover:bg-app-violet-soft/40">
                    <TableCell className="pl-5 font-medium whitespace-normal sm:pl-6">{q.query}</TableCell>
                    <TableCell>
                      <DomainPill domain={q.domain} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{label(q.query_type)}</TableCell>
                    <TableCell className="text-right tabular-nums">{percent(q.confidence_score)}</TableCell>
                    <TableCell className="pr-5 text-right whitespace-nowrap text-muted-foreground sm:pr-6">
                      {format(new Date(q.asked_at), "d MMM, HH:mm")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        <Card title="Knowledge gaps" hint="Topics people ask about that your documents don't cover" className="lg:col-span-2" delay={0.1}>
          {gaps.isPending ? (
            <Rows label="Loading knowledge gaps" />
          ) : gaps.isError ? (
            <EmptyState icon={SearchX} title="Could not load" text="The knowledge gaps could not be loaded. Change a filter to try again." />
          ) : sortedGaps.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="No gaps found" text="A gap appears when the same kind of question goes unanswered at least twice." />
          ) : (
            <Table className="min-w-[56rem]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5 sm:pl-6">Topic</TableHead>
                  <TableHead className="text-right">Occurrences</TableHead>
                  <TableHead className="text-right">Avg confidence</TableHead>
                  <TableHead>Domains</TableHead>
                  <TableHead>Documents</TableHead>
                  <TableHead className="pr-5 sm:pr-6">Recommendation</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedGaps.map((gap, i) => (
                  <TableRow key={`${i}-${gap.topic}`} className={cn("align-top", i === 0 ? "bg-warning-soft/50 hover:bg-warning-soft/70" : "hover:bg-app-violet-soft/40")}>
                    <TableCell className="pl-5 sm:pl-6">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-bold text-warning">Gap</span>
                        <span className="font-semibold">{gap.topic}</span>
                        {i === 0 && <span className="text-xs font-semibold text-warning">Top gap</span>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{gap.occurrences}</TableCell>
                    <TableCell className="text-right tabular-nums">{percent(gap.avg_confidence)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {gap.domains.map((d) => (
                          <DomainPill key={d} domain={d} />
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">
                      {gap.documents.length ? gap.documents.join(", ") : "None"}
                    </TableCell>
                    <TableCell className="max-w-xs pr-5 whitespace-normal sm:pr-6">{gap.recommendation}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}