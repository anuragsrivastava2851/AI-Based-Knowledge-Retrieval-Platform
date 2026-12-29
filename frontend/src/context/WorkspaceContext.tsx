import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

interface WorkspaceValue {
  /** The domain questions are asked in. Empty means every domain. */
  domain: string;
  setDomain: (domain: string) => void;
}

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [domain, setDomain] = useState("");
  const value = useMemo(() => ({ domain, setDomain }), [domain]);
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
