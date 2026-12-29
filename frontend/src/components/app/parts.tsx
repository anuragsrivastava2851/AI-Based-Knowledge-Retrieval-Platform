import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { useId, type ReactNode } from "react";

import type { ConfidenceLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Gentle fade and slide-up used by every app page block. */
export function FadeUp({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={cn(className)}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut", delay }}
    >
      {children}
    </motion.div>
  );
}

export type Tone = "lavender" | "sky" | "mint" | "peach";
const tileTone: Record<Tone, string> = { lavender: "", sky: "tile-sky", mint: "tile-mint", peach: "tile-peach" };

/** 40px gradient-tint icon tile shown at the top of every card. */
export function IconTile({ icon: Icon, tone = "lavender", className }: { icon: LucideIcon; tone?: Tone; className?: string }) {
  return (
    <span className={cn("tile", tileTone[tone], className)}>
      <Icon className="size-5" aria-hidden="true" />
    </span>
  );
}

/** Page header: headline with a highlighted word, a subtitle and the page's main action on the right. */
export function PageHeader({ title, word, text, action }: { title: string; word: string; text: string; action?: ReactNode }) {
  return (
    <FadeUp className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {title} <span className="pill-word">{word}</span>
        </h2>
        <p className="mt-2 max-w-2xl text-base text-muted-foreground">{text}</p>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </FadeUp>
  );
}

/** Card heading row: icon tile, bold title, one muted line and an optional action or badge. */
export function CardHeader({
  icon,
  tone,
  title,
  text,
  action,
  className,
}: {
  icon: LucideIcon;
  tone?: Tone;
  title: string;
  text?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:flex", className)}>
      <IconTile icon={icon} {...(tone ? { tone } : {})} />
      <div className="min-w-0 sm:flex-1">
        <h3 className="truncate text-base font-bold tracking-tight">{title}</h3>
        {text && <p className="truncate text-sm text-muted-foreground">{text}</p>}
      </div>
      {action && <div className="col-span-2 sm:col-span-1 sm:shrink-0">{action}</div>}
    </div>
  );
}

export type BadgeTone = "green" | "amber" | "red" | "gray" | "violet" | "sky";
const badgeTone: Record<BadgeTone, string> = {
  green: "bg-success-soft text-success",
  amber: "bg-warning-soft text-warning",
  red: "bg-danger-soft text-danger",
  gray: "bg-muted text-muted-foreground",
  violet: "bg-app-violet-soft text-primary",
  sky: "bg-tint-sky text-sky",
};

/** The one badge style: pill shape, tinted background, matching text colour. */
export function Badge({ tone = "violet", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return <span className={cn("badge-pill", badgeTone[tone], className)}>{children}</span>;
}

export const confidenceTone: Record<ConfidenceLevel, BadgeTone> = { high: "green", medium: "amber", low: "red", none: "gray" };

export const levelForScore = (score: number): ConfidenceLevel =>
  score >= 0.75 ? "high" : score >= 0.5 ? "medium" : score > 0 ? "low" : "none";

export function DomainPill({ domain }: { domain: string }) {
  return <Badge tone="violet">{domain}</Badge>;
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="tile size-12 rounded-2xl">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-4 text-base font-bold">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Tiny line chart for a metric card. Decorative: the number beside it carries the meaning. */
export function Sparkline({ values, good = true, className }: { values: number[]; good?: boolean; className?: string }) {
  const id = useId();
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((v, i) => [(i / (values.length - 1)) * 100, 26 - ((v - min) / span) * 22] as const);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const color = good ? "var(--primary)" : "var(--danger)";
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true" className={cn("h-8 w-full", className)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L100 30 L0 30 Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Change between the earlier and the recent half of a series, as a fraction. Null when it can't be told. */
export function halfChange(values: number[]): number | null {
  if (values.length < 4) return null;
  const mid = Math.floor(values.length / 2);
  const avg = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / list.length;
  const before = avg(values.slice(0, mid));
  const after = avg(values.slice(mid));
  return before === 0 ? null : (after - before) / before;
}

/** Trend pill: the arrow shows direction, green means the change is good and red means it is not. */
export function TrendPill({ change, higherIsBetter = true }: { change: number; higherIsBetter?: boolean }) {
  const up = change >= 0;
  const good = up === higherIsBetter || Math.abs(change) < 0.005;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <Badge tone={good ? "green" : "red"} className="px-1.5">
      <Icon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{up ? "Up" : "Down"}</span>
      {Math.abs(change * 100).toFixed(Math.abs(change) < 0.1 ? 1 : 0)}%
    </Badge>
  );
}

export function MetricCard({
  icon,
  tone,
  label,
  value,
  series,
  higherIsBetter = true,
  delay = 0,
}: {
  icon: LucideIcon;
  tone?: Tone;
  label: string;
  value: string;
  series?: number[];
  higherIsBetter?: boolean;
  delay?: number;
}) {
  const change = series ? halfChange(series) : null;
  return (
    <FadeUp delay={delay} className="card-app flex min-w-0 flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <IconTile icon={icon} {...(tone ? { tone } : {})} />
        {change !== null && <TrendPill change={change} higherIsBetter={higherIsBetter} />}
      </div>
      <p className="mt-4 truncate text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="truncate text-sm text-muted-foreground">{label}</p>
      {series && series.length > 1 && (
        <Sparkline values={series} good={change === null || change >= 0 === higherIsBetter} className="mt-3" />
      )}
    </FadeUp>
  );
}

/** Circular progress for a 0 to 1 score. */
export function ProgressRing({ value, label }: { value: number; label: string }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <span
      className="relative grid size-20 shrink-0 place-items-center"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(clamped * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg viewBox="0 0 72 72" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="36" cy="36" r={r} fill="none" stroke="var(--tint-lavender)" strokeWidth="7" />
        <circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          stroke="var(--brand-violet)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped)}
        />
      </svg>
      <span className="absolute text-base font-semibold tabular-nums">{Math.round(clamped * 100)}%</span>
    </span>
  );
}

/** Class for a table header cell that stays in view while its card scrolls. */
export const stickyHead = "sticky top-0 z-10 bg-card text-xs font-semibold tracking-wide uppercase shadow-[inset_0_-1px_0_var(--border)]";
export const tableRow = "border-app-border transition-colors duration-200 hover:bg-app-violet-soft/40";

export const percent = (value: number) => `${Math.round(value * 100)}%`;

/** Page container: max 1280px, centred, 24px rhythm. Pages lay their cards out on a 12-column grid inside it. */
export const pageWrap = "mx-auto w-full max-w-[80rem] space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8";
export const grid12 = "grid grid-cols-1 gap-6 lg:grid-cols-12";

/** Earlier name for the page header, still used by pages that have not moved to PageHeader yet. */
export const PageIntro = PageHeader;
