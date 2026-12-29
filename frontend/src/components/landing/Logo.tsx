import { MessageSquareText } from "lucide-react";

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-brand-gradient-strong text-primary-foreground shadow-soft">
        <MessageSquareText className="size-5" aria-hidden="true" />
      </span>
      <span className="text-base font-semibold tracking-tight">Knowledge Assistant</span>
    </span>
  );
}
