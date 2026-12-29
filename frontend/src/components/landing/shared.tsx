import { motion, type Variants } from "framer-motion";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Card reveal: gentle fade and slide up. `custom` is the stagger index. */
const cardUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: "easeOut", delay: i * 0.08 },
  }),
};

export function Reveal({ children, className, index = 0 }: { children: ReactNode; className?: string; index?: number }) {
  return (
    <motion.div
      className={cn(className)}
      custom={index}
      variants={cardUp}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.2 }}
    >
      {children}
    </motion.div>
  );
}

export const container = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

export function SectionHeading({
  eyebrow,
  title,
  accent,
  text,
}: {
  eyebrow: string;
  title: string;
  accent: string;
  text: string;
}) {
  return (
    <Reveal className="mx-auto max-w-2xl text-center">
      <p className="inline-flex rounded-full border bg-card/70 px-3 py-1 text-xs font-semibold tracking-wide text-primary uppercase">
        {eyebrow}
      </p>
      <h2 className="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
        {title} <span className="text-gradient">{accent}</span>
      </h2>
      <p className="mt-4 text-base text-muted-foreground sm:text-lg">{text}</p>
    </Reveal>
  );
}
