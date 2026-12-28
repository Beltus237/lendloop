"use client";

import { UserButton } from "@clerk/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { errorMessage } from "@/lib/errors";
import { Logo } from "./Logo";
import { MainNav } from "./MainNav";

/**
 * Frame for every signed-in page. Pages render only once Convex has accepted
 * the Clerk token and the user's row exists, so their queries can rely on both.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  const syncFromClerk = useMutation(api.users.syncFromClerk);
  const [syncError, setSyncError] = useState<string>();

  useEffect(() => {
    if (!isAuthenticated) return;
    syncFromClerk({}).catch((error: unknown) => setSyncError(errorMessage(error)));
  }, [isAuthenticated, syncFromClerk]);

  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:m-2 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
          <Logo href="/tools" />
          <MainNav isReady={Boolean(me)} isAdmin={me?.role === "admin"} />
          <div className="flex size-8 items-center justify-center">
            <UserButton />
          </div>
        </div>
      </header>
      {/* Extra space at the bottom keeps the phone tab bar off the content. */}
      <main id="content" className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 sm:pt-10 md:pb-16">
        <ErrorNote message={syncError} />
        {me
          ? children
          : !syncError && (
              <p role="status" className="text-muted">
                Getting your account ready…
              </p>
            )}
      </main>
    </>
  );
}
