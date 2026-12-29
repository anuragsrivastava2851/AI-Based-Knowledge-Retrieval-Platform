import { BrainCircuit, FileSearch, MessageSquareQuote, Scissors, Upload } from "lucide-react";

import { container, Reveal, SectionHeading } from "./shared";

const steps = [
  {
    icon: Upload,
    title: "Upload",
    text: "Add your PDF, DOCX, TXT or CSV files to a knowledge domain.",
  },
  {
    icon: Scissors,
    title: "Chunk and embed",
    text: "Documents are split into passages and turned into searchable vectors.",
  },
  {
    icon: BrainCircuit,
    title: "Understand the question",
    text: "The query is cleaned up, and unclear questions get a follow-up.",
  },
  {
    icon: FileSearch,
    title: "Retrieve evidence",
    text: "The most relevant passages are pulled from your documents and scored.",
  },
  {
    icon: MessageSquareQuote,
    title: "Answer with citations",
    text: "A reply is written from that evidence, with sources and a confidence badge.",
  },
];

export function Timeline() {
  return (
    <section id="how-it-works" className={`${container} py-20 sm:py-28`}>
      <SectionHeading
        eyebrow="How it works"
        title="From file to"
        accent="cited answer"
        text="Five steps, each one visible, none of them a black box."
      />
      <ol className="relative mt-14 grid gap-6 lg:grid-cols-5 lg:gap-5">
        <li
          aria-hidden="true"
          className="absolute top-6 bottom-6 left-6 w-px bg-brand-gradient lg:top-6 lg:right-[10%] lg:bottom-auto lg:left-[10%] lg:h-px lg:w-auto"
        />
        {steps.map((step, i) => (
          <li key={step.title} className="relative pl-16 lg:pt-16 lg:pl-0">
            <span className="absolute top-0 left-0 grid size-12 place-items-center rounded-full bg-brand-gradient-strong text-base font-bold text-primary-foreground shadow-soft lg:left-1/2 lg:-translate-x-1/2">
              {i + 1}
            </span>
            <Reveal index={i} className="h-full">
              <div className="card-soft h-full bg-card/80 p-5">
                <span className="tile">
                  <step.icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-3 text-base font-bold">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}
