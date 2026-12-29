import {
  BarChart3,
  Files,
  Gauge,
  HelpCircle,
  History,
  Mic,
  Quote,
  Search,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import { container, Reveal, SectionHeading } from "./shared";

const features: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Files,
    title: "Multi-format ingestion",
    text: "Upload PDF, DOCX, TXT and CSV files. Each one is read, split and indexed automatically.",
  },
  {
    icon: Search,
    title: "Semantic search",
    text: "Finds passages by meaning, not just matching words, so differently phrased questions still land.",
  },
  {
    icon: ShieldCheck,
    title: "Grounded answers",
    text: "Replies are written only from retrieved passages. No evidence means no invented answer.",
  },
  {
    icon: Quote,
    title: "Source transparency",
    text: "Open any answer to see the document, page and exact chunk behind every claim.",
  },
  {
    icon: HelpCircle,
    title: "Smart clarification",
    text: "When a question is vague, the assistant asks a short follow-up instead of guessing.",
  },
  {
    icon: History,
    title: "Conversation memory",
    text: "Follow-up questions keep their context, so you can say \u201cand for part-timers?\u201d",
  },
  {
    icon: Mic,
    title: "Voice input and spoken answers",
    text: "Ask out loud, check the transcript, then listen to the reply read back to you.",
  },
  {
    icon: Gauge,
    title: "Confidence indicator",
    text: "Each answer carries a high, medium or low badge based on how strong the evidence is.",
  },
  {
    icon: BarChart3,
    title: "Knowledge-gap analytics",
    text: "See which questions your documents could not answer and what to add next.",
  },
];

export function Features() {
  return (
    <section id="features" className={`${container} py-20 sm:py-28`}>
      <SectionHeading
        eyebrow="Features"
        title="Everything you need to"
        accent="trust the answer"
        text="From upload to cited reply, each step is built so you can check the work."
      />
      <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {features.map((f, i) => (
          <Reveal key={f.title} index={i % 3}>
            <article className="card-soft h-full bg-card/75 p-6 sm:p-7">
              <span className="grid size-12 place-items-center rounded-xl bg-brand-gradient text-primary-foreground shadow-soft">
                <f.icon className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-lg font-bold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
