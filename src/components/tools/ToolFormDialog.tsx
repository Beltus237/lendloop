"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import type { FormEvent } from "react";
import { api } from "@convex/_generated/api";
import { LIMITS, TOOL_CATEGORIES, TOOL_CONDITIONS, type ToolCategory, type ToolCondition } from "@convex/lib/constants";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { SelectField, TextArea, TextField } from "@/components/ui/Field";
import { useAction } from "@/hooks/useAction";

interface ToolFormDialogProps {
  /** The listing to edit. Leave out to create a new one. */
  tool?: FunctionReturnType<typeof api.tools.listMine>[number];
  onClose: () => void;
}

export function ToolFormDialog({ tool, onClose }: ToolFormDialogProps) {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const { run, isPending, error } = useAction();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    // The selects only offer valid values, and Convex checks them again.
    const fields = {
      name: String(form.get("name")),
      category: form.get("category") as ToolCategory,
      condition: form.get("condition") as ToolCondition,
      description: String(form.get("description")),
    };
    void run(() => (tool ? update({ toolId: tool.id, ...fields }) : create(fields)), {
      success: tool ? "Changes saved" : `${fields.name.trim()} is on the board`,
      onSuccess: onClose,
    });
  }

  return (
    <Dialog title={tool ? "Edit tool" : "List a tool"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label="Name"
          name="name"
          placeholder="Cordless drill"
          defaultValue={tool?.name}
          maxLength={LIMITS.toolName}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Category" name="category" options={TOOL_CATEGORIES} defaultValue={tool?.category} />
          <SelectField label="Condition" name="condition" options={TOOL_CONDITIONS} defaultValue={tool?.condition ?? "good"} />
        </div>
        <TextArea
          label="Short description"
          name="description"
          placeholder="What’s included, and anything a borrower should know"
          defaultValue={tool?.description}
          maxLength={LIMITS.toolDescription}
          required
        />
        <ErrorNote message={error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving…" : tool ? "Save changes" : "List tool"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
