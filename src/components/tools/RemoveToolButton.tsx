"use client";

import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { useAction } from "@/hooks/useAction";

/** Used by owners on their own listings and by admins on any listing. */
export function RemoveToolButton({ toolId, label }: { toolId: Id<"tools">; label: string }) {
  const remove = useMutation(api.tools.remove);
  const { run, isPending, error } = useAction();
  return (
    <div>
      <ConfirmButton
        label={label}
        confirmLabel={`Yes, ${label.toLowerCase()}`}
        disabled={isPending}
        onConfirm={() => void run(() => remove({ toolId }), { success: "Listing removed" })}
      />
      <ErrorNote message={error} />
    </div>
  );
}
