import { Link } from "@tanstack/react-router";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  FileText,
  Mic,
  Quote,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";

import { container } from "./shared";

export function Hero() {
  const { scrollY } = useScroll();
  const orbA = useTransform(scrollY, [0, 800], [0, 120]);
  const orbB = useTransform(scrollY, [0, 800], [0, -80]);
  const orbC = useTransform(scrollY, [0, 800], [0, 60]);

  return (
    <section className="relative isolate overflow-hidden">
      {/* Pastel gradient mesh */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <motion.div style={{ y: orbA }} className="absolute -top-24 -left-24">
          <div className="animate-float size-[28rem] rounded-full bg-orb-lavender opacity-40 blur-3xl" />
        </motion.div>
        <motion.div style={{ y: orbB }} className="absolute top-10 -right-32">
          <div className="animate-float-slow size-[30rem] rounded-full bg-orb-peach opacity-35 blur-3xl" />
        </motion.div>
        <motion.div style={{ y: orbC }} className="absolute bottom-[-10rem] left-1/3">
          <div className="animate-float size-[26rem] rounded-full bg-orb-sky opacity-40 blur-3xl" />
        </motion.div>
      </div>

      <div
        className={`${container} grid items-center gap-14 pt-16 pb-20 sm:pt-24 sm:pb-28 lg:grid-cols-2 lg:gap-10`}
      >
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          <p className="inline-flex items-center gap-2 rounded-full border bg-card/70 px-3.5 py-1.5 text-sm font-medium text-muted-foreground backdrop-blur">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            Answers with sources, every time
          </p>
          <h1 className="mt-6 text-5xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl lg:text-7xl">
            <span className="text-gradient">Ask your documents anything.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground sm:text-xl">
            Get answers you can verify. Every reply shows the exact passages it came from.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/signup" className="btn-brand px-6 py-3 text-base">
              Get started
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <a href="#how-it-works" className="btn-ghost border bg-card/70 px-6 py-3 text-base">
              See how it works
            </a>
          </div>
        </motion.div>

        <motion.div
          className="relative mx-auto w-full max-w-md lg:max-w-lg"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: "easeOut", delay: 0.15 }}
        >
          <div className="animate-float rounded-3xl border bg-card/90 p-5 shadow-glow backdrop-blur sm:p-6">
            <div className="flex items-center gap-2 border-b pb-4">
              <span className="size-2.5 rounded-full bg-orb-peach" />
              <span className="size-2.5 rounded-full bg-orb-lavender" />
              <span className="size-2.5 rounded-full bg-orb-sky" />
              <span className="ml-2 text-xs font-semibold text-muted-foreground">HR workspace</span>
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <p className="max-w-[80%] rounded-2xl rounded-tr-sm bg-brand-gradient-strong px-4 py-2.5 text-sm font-medium text-primary-foreground">
                How many days of paid leave do new employees get?
              </p>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-tint-lavender text-primary">
                <User className="size-4" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-4 flex gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-gradient text-primary-foreground">
                <Sparkles className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-tint-lavender/60 px-4 py-3">
                <p className="text-sm leading-relaxed">
                  New employees get <strong>18 days of paid leave</strong> per year, accrued monthly
                  from their first day.
                </p>
                <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                  High confidence
                </span>
                <div className="mt-3 flex items-center justify-between rounded-xl border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="size-3.5" aria-hidden="true" />
                    Sources (2)
                  </span>
                  <ChevronDown className="size-4" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>

          {/* Satellite mini cards */}
          <div className="absolute -top-8 -left-3 hidden -rotate-6 sm:block lg:-left-14">
            <div className="animate-float-slow flex items-center gap-3 rounded-2xl border bg-card p-3 pr-4 shadow-soft">
              <span className="tile tile-sky">
                <FileText className="size-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-bold">4 file types</span>
                <span className="block text-xs text-muted-foreground">PDF · DOCX · TXT · CSV</span>
              </span>
            </div>
          </div>
          <div className="absolute -right-2 -bottom-8 rotate-3 sm:-right-8">
            <div className="animate-float flex items-center gap-3 rounded-2xl border bg-card p-3 pr-4 shadow-soft">
              <span className="tile tile-mint">
                <Quote className="size-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-bold">Cited sources</span>
                <span className="block text-xs text-muted-foreground">Every answer shows its passages</span>
              </span>
            </div>
          </div>
          <div className="absolute top-1/3 -right-6 hidden rotate-6 lg:-right-16 lg:block">
            <div className="animate-float-slow flex items-center gap-3 rounded-2xl border bg-card p-3 pr-4 shadow-soft">
              <span className="tile tile-peach">
                <Mic className="size-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-bold">Voice ready</span>
                <span className="block text-xs text-muted-foreground">Ask out loud</span>
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
