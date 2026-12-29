import { Link } from "@tanstack/react-router";
import { AlertCircle, Loader2, Lock, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { login } from "@/lib/authService";

import { AuthLayout, Field, PasswordField } from "./AuthLayout";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "Enter a valid email address.";
    if (!password) next.password = "Enter your password.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    try {
      await login({ email, password, remember });
      toast.success("Welcome back");
      // A full load so the whole app picks up the new session.
      window.location.assign("/app/chat");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <AuthLayout variant="login">
      <span className="inline-flex items-center rounded-full bg-app-violet-soft px-3 py-1 text-xs font-bold text-primary">
        Welcome back
      </span>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
        Sign in to <span className="pill-word">continue</span>
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">Enter your details to open your workspace.</p>

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-8 space-y-5">
        {formError && (
          <p role="alert" className="flex gap-2 rounded-xl bg-danger-soft p-3 text-sm text-danger">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {formError}
          </p>
        )}

        <Field
          id="login-email"
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />

        <PasswordField
          id="login-password"
          label="Password"
          icon={Lock}
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          hint={
            <button
              type="button"
              onClick={() => toast.info("Password reset isn't available in this demo.")}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Forgot password?
            </button>
          }
        />

        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="size-4 rounded border-app-border accent-[var(--primary)]"
          />
          Remember me
        </label>

        <button type="submit" disabled={loading} className="btn-violet h-12 w-full text-sm">
          {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {loading ? "Signing in…" : "Sign in"}
        </button>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-app-border" />
          or
          <span className="h-px flex-1 bg-app-border" />
        </div>

        <button type="button" disabled className="btn-outline h-12 w-full text-sm" title="Not available yet">
          Continue with Google
        </button>
      </form>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link to="/signup" className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
