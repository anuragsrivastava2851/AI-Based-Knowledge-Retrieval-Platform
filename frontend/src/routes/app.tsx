import { createFileRoute, Outlet } from "@tanstack/react-router";
import { MotionConfig } from "framer-motion";

import { AppShell } from "@/components/app/AppShell";
import { WorkspaceProvider } from "@/context/WorkspaceContext";

export const Route = createFileRoute("/app")({
  component: AppLayout,
});

function AppLayout() {
  return (
    // Open to everyone for now. Wrap this in ProtectedRoute (src/components/auth) to require sign-in again.
    <MotionConfig reducedMotion="user">
      <WorkspaceProvider>
        <AppShell>
          <Outlet />
        </AppShell>
      </WorkspaceProvider>
    </MotionConfig>
  );
}
