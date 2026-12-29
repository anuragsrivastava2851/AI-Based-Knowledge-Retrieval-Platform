import { Info, Mic, Pause, Play, Square } from "lucide-react";

import { container, Reveal } from "./shared";

const bars = [40, 70, 55, 90, 60, 100, 45, 80, 65, 95, 50, 75, 60, 85, 40, 70, 55, 90, 50, 65];

export function Voice() {
  return (
    <section id="voice" className={`${container} py-20 sm:py-28`}>
      <Reveal>
        <div className="card-soft grid overflow-hidden bg-card/85 lg:grid-cols-2">
          <div className="relative flex min-h-72 flex-col items-center justify-center gap-8 bg-linear-to-br from-tint-lavender via-tint-peach to-tint-sky p-8 sm:p-12">
            <span className="relative grid size-20 place-items-center">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-brand-violet/30 motion-safe:animate-ping"
              />
              <span className="relative grid size-20 place-items-center rounded-full bg-brand-gradient-strong text-primary-foreground shadow-glow">
                <Mic className="size-8" aria-hidden="true" />
              </span>
            </span>
            <div aria-hidden="true" className="flex h-20 items-center gap-1.5">
              {bars.map((h, i) => (
                <span
                  key={i}
                  className="animate-wave w-1.5 rounded-full bg-brand-gradient sm:w-2"
                  style={{ height: `${h}%`, animationDelay: `${(i % 7) * 0.12}s` }}
                />
              ))}
            </div>
          </div>

          <div className="p-8 sm:p-12">
            <p className="inline-flex rounded-full border bg-card/70 px-3 py-1 text-xs font-semibold tracking-wide text-primary uppercase">
              Voice
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
              Ask out loud. <span className="text-gradient">Listen to the answer.</span>
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Speak your question and watch it turn into text. You see the transcript first, so you
              can fix a misheard word before anything is sent.
            </p>
            <div className="mt-5 rounded-2xl border bg-tint-sky/50 p-4">
              <p className="text-xs font-semibold text-muted-foreground">Transcript preview</p>
              <p className="mt-1 text-sm font-medium">
                “What is the notice period for full-time staff?”
              </p>
            </div>
            <p className="mt-5 text-base leading-relaxed text-muted-foreground">
              Answers can be read aloud, and you stay in control with pause, resume and stop.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
              <li className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5">
                <Pause className="size-4 text-primary" aria-hidden="true" /> Pause
              </li>
              <li className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5">
                <Play className="size-4 text-primary" aria-hidden="true" /> Resume
              </li>
              <li className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5">
                <Square className="size-4 text-primary" aria-hidden="true" /> Stop
              </li>
            </ul>
            <p className="mt-6 inline-flex items-start gap-2 text-sm text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Works best in Chrome and Edge.
            </p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
