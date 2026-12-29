import { createFileRoute } from "@tanstack/react-router";

import { EvaluationPage } from "@/components/evaluation/EvaluationPage";

export const Route = createFileRoute("/app/evaluation")({
  head: () => ({
    meta: [
      { title: "Evaluation — AskDocs" },
      { name: "description", content: "Answer quality scores for AskDocs, before and after." },
      { property: "og:title", content: "Evaluation — AskDocs" },
      { property: "og:description", content: "Answer quality scores for AskDocs, before and after." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EvaluationPage,
});
