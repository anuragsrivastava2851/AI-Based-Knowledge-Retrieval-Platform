import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, ChevronDown, FileText, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

import { container, Reveal, SectionHeading } from "./shared";

const sources = [
  {
    doc: "employee-handbook.pdf",
    page: "Page 12",
    score: 94,
    before: "Section 4.2 Leave. ",
    used: "Full-time employees are entitled to 18 days of paid annual leave per calendar year.",
    after: " Public holidays are counted separately.",
  },
  {
    doc: "leave-policy.docx",
    page: "Page 3",
    score: 87,
    before: "",
    used: "Leave accrues at 1.5 days per month, starting on the first day of employment.",
    after: " Unused days carry over up to a limit of five.",
  },
];

export function Transparency() {
  const [open, setOpen] = useState(false);

  return (
    <section id="transparency" className={`${container} py-20 sm:py-28`}>
      <SectionHeading
        eyebrow="Transparency"
        title="See exactly"
        accent="where it came from"
        text="Try it: expand the sources under this sample answer."
      />
      <Reveal className="mx-auto mt-14 max-w-4xl">
        <div className="card-soft bg-card/85 p-6 backdrop-blur sm:p-10">
          <p className="text-sm font-semibold text-muted-foreground">
            Q: How many days of paid leave do new employees get?
          </p>
          <div className="mt-4 flex gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-gradient text-primary-foreground">
              <Sparkles className="size-5" aria-hidden="true" />
            </span>
            <p className="text-lg leading-relaxed sm:text-xl">
              New employees get <strong>18 days of paid leave</strong> per year. It accrues at{" "}
              <strong>1.5 days per month</strong> from their first day of employment.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1.5 text-sm font-semibold text-success">
              <ShieldCheck className="size-4" aria-hidden="true" />
              High confidence
            </span>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="sample-sources"
              className="btn-brand px-5 py-2 text-sm"
            >
              {open ? "Hide sources" : "Expand sources"}
              <ChevronDown
                className={cn("size-4 transition-transform", open && "rotate-180")}
                aria-hidden="true"
              />
            </button>
          </div>

          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                id="sample-sources"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="overflow-hidden"
              >
                <ul className="grid gap-4 pt-6 md:grid-cols-2">
                  {sources.map((s) => (
                    <li key={s.doc} className="rounded-2xl border bg-tint-lavender/40 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex min-w-0 items-center gap-2 text-sm font-bold">
                          <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
                          <span className="truncate">{s.doc}</span>
                        </span>
                        <span className="rounded-full border bg-card px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                          {s.page}
                        </span>
                      </div>
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                          <span>Relevance</span>
                          <span>{s.score}%</span>
                        </div>
                        <div
                          className="mt-1.5 h-2 overflow-hidden rounded-full bg-card"
                          role="progressbar"
                          aria-label={`Relevance of ${s.doc}`}
                          aria-valuenow={s.score}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <motion.div
                            className="h-full rounded-full bg-brand-gradient"
                            initial={{ width: 0 }}
                            animate={{ width: `${s.score}%` }}
                            transition={{ duration: 0.7, ease: "easeOut", delay: 0.2 }}
                          />
                        </div>
                      </div>
                      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                        {s.before}
                        <mark className="rounded bg-tint-peach px-1 py-0.5 font-medium text-foreground">
                          {s.used}
                        </mark>
                        {s.after}
                      </p>
                      <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        Highlighted text was used in the answer
                      </p>
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Reveal>
    </section>
  );
}
