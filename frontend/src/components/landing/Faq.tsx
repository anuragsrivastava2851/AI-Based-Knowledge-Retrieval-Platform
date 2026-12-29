import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

import { container, Reveal, SectionHeading } from "./shared";

const faqs = [
  {
    q: "What file types are supported?",
    a: "PDF, DOCX, TXT and CSV. Scanned PDFs that are only images, with no selectable text, can’t be read yet.",
  },
  {
    q: "Does it make things up?",
    a: "It is built not to. Answers are written only from passages found in your documents, and when nothing relevant is found it says so. No AI is perfect, which is why every answer shows its sources and a confidence badge so you can check.",
  },
  {
    q: "How does it handle unclear questions?",
    a: "If a question is vague or could mean several things, the Clarification agent asks one short follow-up before answering, rather than picking a meaning for you.",
  },
  {
    q: "Is my data stored?",
    a: "Yes. Uploaded documents are split into passages and saved in a vector database so they can be searched later. They stay inside the domain you uploaded them to. To write an answer, your question and the matching passages are sent to the Gemini model.",
  },
  {
    q: "Does voice work in every browser?",
    a: "No. Voice relies on the browser’s Web Speech API, which works best in Chrome and Edge. In other browsers it may be limited or missing, and typing always works.",
  },
  {
    q: "How are knowledge gaps found?",
    a: "Questions that end with low confidence or no matching evidence are recorded and grouped by topic. The analytics page lists them with a suggestion for what document to add.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className={`${container} py-20 sm:py-28`}>
      <SectionHeading
        eyebrow="FAQ"
        title="Short,"
        accent="honest answers"
        text="The things people ask before they upload their first file."
      />
      <div className="mx-auto mt-14 max-w-3xl space-y-3">
        {faqs.map((item, i) => {
          const isOpen = open === i;
          return (
            <Reveal key={item.q} index={i % 3}>
              <div className="card-soft bg-card/85">
                <h3>
                  <button
                    type="button"
                    id={`faq-button-${i}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex w-full items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-base font-bold sm:px-6 sm:py-5"
                  >
                    {item.q}
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-full bg-tint-lavender text-primary transition-transform duration-300",
                        isOpen && "rotate-45",
                      )}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                    </span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`faq-panel-${i}`}
                      role="region"
                      aria-labelledby={`faq-button-${i}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: "easeOut" }}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground sm:px-6 sm:text-base">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
