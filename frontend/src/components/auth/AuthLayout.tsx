import { Link } from "@tanstack/react-router";
import { MotionConfig, motion } from "framer-motion";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Mic,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/utils";

type Variant = "login" | "signup";

export function Logo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5" aria-label="Knowledge Assistant home">
      <span className="grid size-10 place-items-center rounded-xl bg-violet-gradient text-primary-foreground shadow-soft">
        <Sparkles className="size-5" aria-hidden="true" />
      </span>
      <span className="text-lg font-semibold tracking-tight">Knowledge Assistant</span>
    </Link>
  );
}

function Float({ className, children, delay = 0 }: { className?: string; children: ReactNode; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: "easeOut" }}
      className={cn("card-app absolute p-3.5", className)}
    >
      {children}
    </motion.div>
  );
}

function ChatMock() {
  return (
    <div className="space-y-3">
      <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-violet-gradient px-3.5 py-2 text-sm font-medium text-primary-foreground">
        What is the hotel limit in Tier-1 cities?
      </p>
      <div className="rounded-2xl rounded-bl-md border border-app-border bg-card p-3.5">
        <p className="text-sm leading-relaxed">
          Hotels are reimbursed up to <strong>Rs. 6,000 per night</strong> in Tier-1 cities [1].
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-xs font-bold text-success">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            High confidence
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-app-border px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            <FileText className="size-3.5" aria-hidden="true" />
            Sources (2)
          </span>
        </div>
      </div>
    </div>
  );
}

function LoginPanel() {
  return (
    <>
      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-app-border bg-card/80 px-3 py-1.5 text-sm font-semibold text-primary">
        <Sparkles className="size-4" aria-hidden="true" />
        Welcome back
      </span>
      <h2 className="mt-6 text-4xl leading-[1.1] font-semibold tracking-tight xl:text-5xl">
        Pick up right where you <span className="pill-word">left off</span>.
      </h2>
      <p className="mt-4 max-w-md text-base text-muted-foreground">
        Your documents, your questions and every cited answer are waiting for you.
      </p>
      <div className="relative mt-10 h-[19rem] max-w-lg">
        <Float className="top-0 left-0 w-[88%] rotate-[-1.5deg]" delay={0.1}>
          <ChatMock />
        </Float>
        <Float className="right-0 bottom-0 flex items-center gap-3 rotate-[3deg]" delay={0.3}>
          <span className="grid size-9 place-items-center rounded-xl bg-app-violet-soft text-primary">
            <Mic className="size-4.5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-bold">Voice ready</span>
            <span className="block text-xs text-muted-foreground">Ask out loud</span>
          </span>
        </Float>
        <Float className="bottom-2 left-4 flex items-center gap-3 rotate-[-3deg]" delay={0.45}>
          <span className="grid size-9 place-items-center rounded-xl bg-success-soft text-success">
            <FileText className="size-4.5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-bold">Cited sources</span>
            <span className="block text-xs text-muted-foreground">Every answer shows proof</span>
          </span>
        </Float>
      </div>
    </>
  );
}

const perks = [
  "Upload PDF, DOCX, TXT and CSV files",
  "Answers always show their sources",
  "Speak your question, hear the answer",
];

function SignupPanel() {
  return (
    <>
      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-app-border bg-card/80 px-3 py-1.5 text-sm font-semibold text-primary">
        <Sparkles className="size-4" aria-hidden="true" />
        Free to try
      </span>
      <h2 className="mt-6 text-4xl leading-[1.1] font-semibold tracking-tight xl:text-5xl">
        Start asking your <span className="pill-word">documents</span>.
      </h2>
      <ul className="mt-6 max-w-md space-y-3">
        {perks.map((perk) => (
          <li key={perk} className="flex items-start gap-2.5 text-base">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            {perk}
          </li>
        ))}
      </ul>
      <div className="relative mt-10 h-60 max-w-lg">
        <Float className="top-0 left-0 w-60 rotate-[-2deg]" delay={0.1}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Confidence trend</span>
            <BarChart3 className="size-4 text-primary" aria-hidden="true" />
          </div>
          <div className="mt-3 flex h-20 items-end gap-1.5" aria-hidden="true">
            {[38, 52, 46, 64, 58, 76, 88].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-md bg-violet-gradient" style={{ height: `${h}%`, opacity: 0.55 + i * 0.06 }} />
            ))}
          </div>
        </Float>
        <Float className="top-6 right-0 w-44 rotate-[3deg]" delay={0.3}>
          <span className="grid size-9 place-items-center rounded-xl bg-app-violet-soft text-primary">
            <FileText className="size-4.5" aria-hidden="true" />
          </span>
          <p className="mt-2 text-sm font-bold">4 file types</p>
          <p className="text-xs text-muted-foreground">PDF · DOCX · TXT · CSV</p>
        </Float>
        <Float className="right-6 bottom-0 flex items-center gap-3 rotate-[-2deg]" delay={0.45}>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-xs font-bold text-success">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            High confidence
          </span>
        </Float>
      </div>
    </>
  );
}

const tints: Record<Variant, string> = {
  login: "linear-gradient(160deg, #efeaff 0%, #f7f4ff 50%, #e8f1ff 100%)",
  signup: "linear-gradient(200deg, #e4f3ff 0%, #f7f4ff 50%, #fff0e6 100%)",
};

export function AuthLayout({ variant, children }: { variant: Variant; children: ReactNode }) {
  const panelRight = variant === "signup";
  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-page grid min-h-screen lg:grid-cols-2">
        <aside
          className={cn(
            "relative hidden flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14",
            panelRight && "lg:order-2",
          )}
          style={{ background: tints[variant] }}
        >
          <div className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
          <div className="relative flex items-center justify-between">
            <Logo />
            <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to home
            </Link>
          </div>
          <div className="relative flex flex-col py-10">
            {variant === "login" ? <LoginPanel /> : <SignupPanel />}
          </div>
          <p className="relative text-sm text-muted-foreground">Answers you can verify, from your own documents.</p>
        </aside>

        <main className="flex flex-col px-5 py-8 sm:px-10 lg:justify-center">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Logo />
            <Link to="/" className="text-sm font-semibold text-muted-foreground">
              Home
            </Link>
          </div>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="mx-auto w-full max-w-md"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </MotionConfig>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon: LucideIcon;
  error?: string;
  trailing?: ReactNode;
  hint?: ReactNode;
};

export function Field({ id, label, icon: Icon, error, trailing, hint, className, ...props }: FieldProps) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {hint}
      </div>
      <div className="relative mt-1.5">
        <Icon className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn("input-app h-12 pl-11", trailing ? "pr-12" : undefined, error && "border-danger", className)}
          {...props}
        />
        {trailing && <div className="absolute top-1/2 right-2 -translate-y-1/2">{trailing}</div>}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function PasswordField(props: Omit<FieldProps, "type" | "trailing" | "icon"> & { icon: LucideIcon }) {
  const [shown, setShown] = useState(false);
  return (
    <Field
      {...props}
      type={shown ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? "Hide password" : "Show password"}
          className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-app-violet-soft hover:text-foreground"
        >
          {shown ? <EyeOff className="size-4.5" aria-hidden="true" /> : <Eye className="size-4.5" aria-hidden="true" />}
        </button>
      }
    />
  );
}