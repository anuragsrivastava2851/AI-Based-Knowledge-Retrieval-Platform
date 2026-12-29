import { createFileRoute } from "@tanstack/react-router";

import { AnalyticsPage } from "@/components/analytics/AnalyticsPage";
import { parseAnalyticsSearch } from "@/lib/analyticsSearch";

export const Route = createFileRoute("/app/analytics")({
  validateSearch: (search: Record<string, unknown>) => parseAnalyticsSearch(search),
  head: () => ({
    meta: [
      { title: "Analytics — Knowledge Assistant" },
      { name: "description", content: "See confidence trends, frequent questions and knowledge gaps." },
      { property: "og:title", content: "Analytics — Knowledge Assistant" },
      { property: "og:description", content: "See confidence trends, frequent questions and knowledge gaps." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AnalyticsPage,
});
