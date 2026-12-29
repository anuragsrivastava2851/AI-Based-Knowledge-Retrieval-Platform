import { createFileRoute } from "@tanstack/react-router";

import { AboutPage } from "@/components/about/AboutPage";

export const Route = createFileRoute("/app/about")({
  head: () => ({
    meta: [
      { title: "How it works — Knowledge Assistant" },
      { name: "description", content: "How Knowledge Assistant turns your documents into cited answers." },
      { property: "og:title", content: "How it works — Knowledge Assistant" },
      { property: "og:description", content: "How Knowledge Assistant turns your documents into cited answers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AboutPage,
});
