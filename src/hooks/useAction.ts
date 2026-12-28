"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/errors";

interface ActionOptions {
  /** Shown as a short confirmation when the action worked. */
  success?: string;
  onSuccess?: () => void;
}

/** Runs a mutation while tracking its pending and error states for the UI. */
export function useAction() {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string>();
  const showToast = useToast();

  async function run(action: () => Promise<unknown>, { success, onSuccess }: ActionOptions = {}) {
    setIsPending(true);
    setError(undefined);
    try {
      await action();
      if (success) showToast(success);
      onSuccess?.();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setIsPending(false);
    }
  }

  return { run, isPending, error };
}
