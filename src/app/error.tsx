"use client";

import { Button } from "@/components/ui/Button";
import { errorMessage } from "@/lib/errors";

/** Shown when a page fails to load its data. */
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-display text-2xl">This page didn’t load</h1>
      <p className="mt-2 mb-6 text-muted">{errorMessage(error)}</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
