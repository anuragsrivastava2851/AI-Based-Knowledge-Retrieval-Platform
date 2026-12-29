import { Link } from "@tanstack/react-router";
import { AlertCircle, Loader2, Lock, Mail, User } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { signup } from "@/lib/authService";
import { cn } from "@/lib/utils";

import { AuthLayout, Field, PasswordField } from "./AuthLayout";

const strengthLabels = ["Too short", "Weak", "Fair", "Good", "Strong"];
const strengthColors = ["bg-muted", "bg-danger", "bg-warning", "bg-success", "bg-success"];

function strengthOf(password: string): number {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return password.length < 8 ? Math.min(score, 1) : score;
}

type Errors = { name?: string; email?: string; password?: string; confirm?: string; terms?: string };

export function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => strengthOf(password), [password]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    if (name.trim().length < 2) next.name = "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "Enter a valid email address.";
    if (password.length < 8) next.password = "Use at least 8 characters.";
    if (confirm !== password) next.confirm = "The passwords don't match.";
    if (!terms) next.terms = "Please accept the terms to continue.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    try {
      await signup({ name, email, password });
      toast.success("Account created. Welcome aboard!");
      window.location.assign("/app/chat");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <AuthLayout variant="signup">
      <span className="inline-flex items-center rounded-full bg-app-violet-soft px-3 py-1 text-xs font-bold text-primary">
        Create your account
      </span>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
        Get <span className="pill-word">started</span> in a minute
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">Make an account to upload documents and start asking.</p>

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-8 space-y-4">
        {formError && (
          <p role="alert" className="flex gap-2 rounded-xl bg-danger-soft p-3 text-sm text-danger">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {formError}
          </p>
        )}

        <Field
          id="signup-name"
          label="Full name"
          icon={User}
          autoComplete="name"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <Field
          id="signup-email"
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />

        <div>
          <PasswordField
            id="signup-password"
            label="Password"
            icon={Lock}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          {password && (
            <div className="mt-2" aria-live="polite">
              <div className="flex gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className={cn("h-1.5 flex-1 rounded-full transition-colors", i <= strength ? strengthColors[strength] : "bg-muted")}
                  />
                ))}
              </div>
              <p className="mt-1 text-xs font-medium text-muted-foreground">Password strength: {strengthLabels[strength]}</p>
            </div>
          )}
        </div>

        <PasswordField
          id="signup-confirm"
          label="Confirm password"
          icon={Lock}
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />

        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              className="mt-0.5 size-4 rounded border-app-border accent-[var(--primary)]"
            />
            <span>I agree to the terms of use and privacy policy.</span>
          </label>
          {errors.terms && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {errors.terms}
            </p>
          )}
        </div>

        <button type="submit" disabled={loading} className="btn-violet h-12 w-full text-sm">
          {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}