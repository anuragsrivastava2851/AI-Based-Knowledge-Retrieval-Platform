/**
 * Supabase-backed sign-in.
 * Keeps the same exports as the old placeholder (AuthUser, getSession, signup,
 * login, logout) so the rest of the app does not change.
 * getSession() stays synchronous: the signed-in user is cached in the browser
 * and refreshed whenever Supabase reports a change.
 */
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

const SESSION_KEY = "ka.demo.session";

function toAuthUser(u: User): AuthUser {
  const email = u.email ?? "";
  const meta = (u.user_metadata ?? {}) as { name?: string };
  return {
    id: u.id,
    name: (meta.name && String(meta.name).trim()) || email.split("@")[0] || "User",
    email,
  };
}

function saveSession(user: AuthUser, remember: boolean) {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

export function getSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

// If Supabase ends the session (expired, signed out elsewhere), clear the cache.
if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") clearSession();
  });
}

export async function signup(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const email = input.email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: { data: { name: input.name.trim() } },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("already registered") || msg.includes("already exists")) {
      throw new Error("An account with this email already exists. Try signing in.");
    }
    if (msg.includes("password")) {
      throw new Error("That password is too weak. Use at least 8 characters.");
    }
    if (msg.includes("rate limit")) {
      throw new Error("Too many attempts. Please wait a minute and try again.");
    }
    throw new Error(error.message);
  }

  // With email confirmation on, an existing email returns a user with no identities.
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    throw new Error("An account with this email already exists. Try signing in.");
  }
  if (!data.session || !data.user) {
    throw new Error("Account created. Check your email to confirm it, then sign in.");
  }

  const user = toAuthUser(data.user);
  saveSession(user, true);
  return user;
}

export async function login(input: {
  email: string;
  password: string;
  remember: boolean;
}): Promise<AuthUser> {
  const email = input.email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: input.password,
  });

  if (error || !data.user) {
    const msg = (error?.message ?? "").toLowerCase();
    if (msg.includes("email not confirmed")) {
      throw new Error("Please confirm your email first, then sign in.");
    }
    if (msg.includes("rate limit")) {
      throw new Error("Too many attempts. Please wait a minute and try again.");
    }
    throw new Error("That email and password don't match. Please try again.");
  }

  const user = toAuthUser(data.user);
  saveSession(user, input.remember);
  return user;
}

export function logout() {
  clearSession();
  void supabase.auth.signOut();
}