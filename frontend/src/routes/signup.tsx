import { createFileRoute } from "@tanstack/react-router";

import { SignupPage } from "@/components/auth/SignupPage";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Get started — AskDocs" },
      { name: "description", content: "Create a AskDocs account." },
      { property: "og:title", content: "Get started — AskDocs" },
      { property: "og:description", content: "Create a AskDocs account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SignupPage,
});