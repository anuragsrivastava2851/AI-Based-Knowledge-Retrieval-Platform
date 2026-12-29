import { MessageSquareText } from "lucide-react";

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-10 shrink-0" />
      <span className="text-base font-semibold tracking-tight">AskDocs</span>
    </span>
  );
}
