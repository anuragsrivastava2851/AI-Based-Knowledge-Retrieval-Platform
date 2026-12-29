import { createFileRoute } from "@tanstack/react-router";

import { LoginPage } from "@/components/auth/LoginPage";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Knowledge Assistant" },
      { name: "description", content: "Sign in to Knowledge Assistant." },
      { property: "og:title", content: "Sign in — Knowledge Assistant" },
      { property: "og:description", content: "Sign in to Knowledge Assistant." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LoginPage,
});