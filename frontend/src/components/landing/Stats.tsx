import { animate, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { container, Reveal } from "./shared";

const stats = [
  { value: 4, suffix: "", label: "file types", tint: "bg-tint-lavender/70" },
  { value: 5, suffix: "", label: "AI agents", tint: "bg-tint-sky/70" },
  { value: 3, suffix: "+", label: "knowledge domains", tint: "bg-tint-peach/70" },
  { value: 100, suffix: "%", label: "source-cited answers", tint: "bg-tint-mint/70" },
];

function CountUp({ value, suffix }: { value: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (!inView || reduce) return;
    const controls = animate(0, value, {
      duration: 1.2,
      ease: "easeOut",
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, reduce, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {shown}
      {suffix}
    </span>
  );
}

export function Stats() {
  return (
    <section aria-label="Key numbers" className={`${container} pb-20`}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        {stats.map((s, i) => (
          <Reveal key={s.label} index={i}>
            <div className={cn("card-soft h-full p-6 text-center sm:p-8", s.tint)}>
              <p className="text-gradient text-4xl font-semibold sm:text-5xl">
                <CountUp value={s.value} suffix={s.suffix} />
              </p>
              <p className="mt-2 text-sm font-medium text-muted-foreground sm:text-base">
                {s.label}
              </p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
