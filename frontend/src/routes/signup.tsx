import { createFileRoute } from "@tanstack/react-router";

import { SignupPage } from "@/components/auth/SignupPage";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Get started — Knowledge Assistant" },
      { name: "description", content: "Create a Knowledge Assistant account." },
      { property: "og:title", content: "Get started — Knowledge Assistant" },
      { property: "og:description", content: "Create a Knowledge Assistant account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SignupPage,
});