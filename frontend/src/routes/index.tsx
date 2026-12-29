import { createFileRoute } from "@tanstack/react-router";
import { MotionConfig } from "framer-motion";

import { Agents } from "@/components/landing/Agents";
import { AnalyticsPreview } from "@/components/landing/AnalyticsPreview";
import { Domains } from "@/components/landing/Domains";
import { Faq } from "@/components/landing/Faq";
import { Features } from "@/components/landing/Features";
import { FinalCta } from "@/components/landing/FinalCta";
import { Footer } from "@/components/landing/Footer";
import { Hero } from "@/components/landing/Hero";
import { Navbar, ScrollProgress } from "@/components/landing/Navbar";
import { Stats } from "@/components/landing/Stats";
import { TechStack } from "@/components/landing/TechStack";
import { Timeline } from "@/components/landing/Timeline";
import { Transparency } from "@/components/landing/Transparency";
import { Voice } from "@/components/landing/Voice";

const title = "Knowledge Assistant — Ask your documents anything";
const description =
  "Upload PDF, DOCX, TXT and CSV files and ask questions. Every answer cites its sources and shows a confidence badge, so you can verify it.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-page min-h-screen overflow-x-clip">
        <ScrollProgress />
        <Navbar />
        <main>
          <Hero />
          <Stats />
          <Features />
          <Timeline />
          <Agents />
          <Transparency />
          <Voice />
          <Domains />
          <AnalyticsPreview />
          <TechStack />
          <Faq />
          <FinalCta />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
