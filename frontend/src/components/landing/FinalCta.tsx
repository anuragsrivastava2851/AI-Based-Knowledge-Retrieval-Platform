import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { container, Reveal } from "./shared";

export function FinalCta() {
  return (
    <section className={`${container} py-20 sm:py-28`}>
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl bg-brand-gradient-strong px-6 py-16 text-center text-primary-foreground shadow-glow sm:px-12 sm:py-24">
          <div
            aria-hidden="true"
            className="absolute -top-24 -right-16 size-72 rounded-full bg-primary-foreground/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-24 -left-16 size-72 rounded-full bg-primary-foreground/10 blur-3xl"
          />
          <h2 className="relative text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
            Start asking your documents
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-base font-medium sm:text-lg">
            Upload a file, ask a question, and check the sources yourself.
          </p>
          <Link
            to="/signup"
            className="relative mt-8 inline-flex items-center gap-2 rounded-full bg-card px-7 py-3.5 text-base font-bold text-primary shadow-soft transition-[translate] duration-200 hover:-translate-y-0.5 focus-visible:outline-primary-foreground"
          >
            Get started
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
