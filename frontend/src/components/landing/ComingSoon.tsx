import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { Logo } from "./Logo";

export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <main className="bg-page grid min-h-screen place-items-center px-4 py-16">
      <div className="w-full max-w-md rounded-3xl border bg-card/85 p-8 text-center shadow-soft sm:p-10">
        <div className="flex justify-center">
          <Logo />
        </div>
        <h1 className="mt-8 text-3xl font-semibold tracking-tight">
          <span className="text-gradient">{title}</span>
        </h1>
        <p className="mt-3 text-base text-muted-foreground">{text}</p>
        <Link to="/" className="btn-ghost mt-8 border px-5 py-2.5 text-sm">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to home
        </Link>
      </div>
    </main>
  );
}
