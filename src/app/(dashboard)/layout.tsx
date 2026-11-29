"use client";

import { useEffect, useRef } from "react";
import { useConvexAuth, useQuery, useMutation } from "convex/react";
import { UserButton } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { api } from "@convex/_generated/api";
import { DemoMode } from "@/components/demo-mode";
import { NavSidebar } from "@/components/nav-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { ErrorBoundary } from "@/components/error-boundary";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const convexUser = useQuery(
    api.users.getCurrentUser,
    isAuthenticated ? {} : "skip"
  );
  // Creates the user's own record on first sign-in. The server takes the
  // identity from the verified Clerk session, not from anything sent here.
  const ensureCurrentUser = useMutation(api.users.ensureCurrentUser);
  const creatingRef = useRef(false);

  useEffect(() => {
    if (isAuthenticated && convexUser === null && !creatingRef.current) {
      creatingRef.current = true;
      ensureCurrentUser({})
        .catch(console.error)
        .finally(() => {
          creatingRef.current = false;
        });
    }
  }, [isAuthenticated, convexUser, ensureCurrentUser]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    redirect("/sign-in");
  }

  // Wait for user record to exist before rendering children
  if (!convexUser) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!convexUser.isActive) {
    return (
      <div className="flex h-screen items-center justify-center p-6">
        <div className="flex max-w-sm flex-col items-center gap-4 text-center">
          <p className="text-base font-semibold">Waiting for access</p>
          <p className="text-sm text-muted-foreground">
            Your account is set up. An Admin needs to activate it under Settings &gt; Users before you can see contacts and proposals.
          </p>
          <UserButton />
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full">
        <NavSidebar />
        <main className="flex-1 overflow-y-auto bg-background">
          <div className="flex items-center gap-2 border-b border-border px-4 py-2 md:hidden">
            <SidebarTrigger />
            <span className="text-sm font-semibold">ProposalFlow</span>
          </div>
          <div className="p-6">
            <ErrorBoundary>
              {children}
            </ErrorBoundary>
          </div>
          <DemoMode />
        </main>
      </div>
    </SidebarProvider>
  );
}
