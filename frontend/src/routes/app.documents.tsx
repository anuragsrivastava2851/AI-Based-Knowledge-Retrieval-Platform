import { createFileRoute } from "@tanstack/react-router";

import { DocumentsPage } from "@/components/documents/DocumentsPage";

export const Route = createFileRoute("/app/documents")({
  head: () => ({
    meta: [
      { title: "Documents — Knowledge Assistant" },
      { name: "description", content: "Upload and manage the documents your answers come from." },
      { property: "og:title", content: "Documents — Knowledge Assistant" },
      { property: "og:description", content: "Upload and manage the documents your answers come from." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DocumentsPage,
});