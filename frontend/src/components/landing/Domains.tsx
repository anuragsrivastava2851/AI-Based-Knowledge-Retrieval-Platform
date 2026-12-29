import { Code2, Landmark, MessageCircleQuestion, Users, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { container, Reveal, SectionHeading } from "./shared";

const domains: { icon: LucideIcon; name: string; tint: string; questions: string[] }[] = [
  {
    icon: Users,
    name: "HR",
    tint: "bg-tint-peach/80",
    questions: [
      "How many sick days can I take without a doctor’s note?",
      "What is the notice period for full-time staff?",
    ],
  },
  {
    icon: Code2,
    name: "Python",
    tint: "bg-tint-sky/80",
    questions: [
      "When should I use a generator instead of a list?",
      "How do I read a CSV file with the csv module?",
    ],
  },
  {
    icon: Landmark,
    name: "Finance",
    tint: "bg-tint-mint/80",
    questions: [
      "What is the approval limit for travel expenses?",
      "When are quarterly budget reports due?",
    ],
  },
];

export function Domains() {
  return (
    <section id="domains" className={`${container} py-20 sm:py-28`}>
      <SectionHeading
        eyebrow="Domains"
        title="Separate spaces for"
        accent="separate knowledge"
        text="Keep each subject in its own domain and ask questions inside it."
      />
      <div className="mt-14 grid gap-5 md:grid-cols-3 lg:gap-6">
        {domains.map((d, i) => (
          <Reveal key={d.name} index={i}>
            <article className={cn("card-soft h-full p-6 sm:p-8", d.tint)}>
              <span className="grid size-12 place-items-center rounded-xl bg-card text-primary shadow-soft">
                <d.icon className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-2xl font-semibold">{d.name}</h3>
              <ul className="mt-5 space-y-3">
                {d.questions.map((q) => (
                  <li
                    key={q}
                    className="flex gap-2.5 rounded-xl border bg-card/80 p-3 text-sm font-medium"
                  >
                    <MessageCircleQuestion
                      className="mt-0.5 size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    {q}
                  </li>
                ))}
              </ul>
            </article>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-8 text-center">
        <p className="inline-flex rounded-full border bg-card/80 px-4 py-2 text-sm font-semibold">
          Domains never mix.
        </p>
      </Reveal>
    </section>
  );
}
