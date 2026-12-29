import { createFileRoute } from "@tanstack/react-router";

import { ChatPage } from "@/components/chat/ChatPage";

export const Route = createFileRoute("/app/chat")({
  head: () => ({
    meta: [
      { title: "Chat — AskDocs" },
      { name: "description", content: "Ask questions about your documents and check the sources behind every answer." },
      { property: "og:title", content: "Chat — AskDocs" },
      { property: "og:description", content: "Ask questions about your documents and check the sources behind every answer." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ChatPage,
});