import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import * as authService from "@/lib/authService";
import type { AuthUser } from "@/lib/authService";

interface AuthContextValue {
  user: AuthUser | null;
  /** False until the saved session has been read in the browser. */
  ready: boolean;
  signup: (input: { name: string; email: string; password: string }) => Promise<AuthUser>;
  login: (input: { email: string; password: string; remember: boolean }) => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setUser(authService.getSession());
    setReady(true);
  }, []);

  const signup = useCallback<AuthContextValue["signup"]>(async (input) => {
    const created = await authService.signup(input);
    setUser(created);
    return created;
  }, []);

  const login = useCallback<AuthContextValue["login"]>(async (input) => {
    const found = await authService.login(input);
    setUser(found);
    return found;
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, ready, signup, login, logout }),
    [user, ready, signup, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
