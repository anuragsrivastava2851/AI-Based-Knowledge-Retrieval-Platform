import { createFileRoute } from "@tanstack/react-router";

import { LoginPage } from "@/components/auth/LoginPage";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — AskDocs" },
      { name: "description", content: "Sign in to AskDocs." },
      { property: "og:title", content: "Sign in — AskDocs" },
      { property: "og:description", content: "Sign in to AskDocs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LoginPage,
});