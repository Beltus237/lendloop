"use client";

import { useMutation } from "convex/react";
import { useState, type FormEvent } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { LIMITS } from "@convex/lib/constants";
import { daysBetween, isValidDay } from "@convex/lib/dates";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { TextArea, TextField } from "@/components/ui/Field";
import { PillGroup } from "@/components/ui/PillGroup";
import { useAction } from "@/hooks/useAction";
import { addDays, formatDay, localDay } from "@/lib/dates";

/** Common loan lengths, in days. */
const LENGTHS = [
  { value: "1", label: "1 day" },
  { value: "3", label: "3 days" },
  { value: "7", label: "1 week" },
  { value: "14", label: "2 weeks" },
] as const;

interface RequestDialogProps {
  tool: { id: Id<"tools">; name: string; ownerName: string };
  onClose: () => void;
}

export function RequestDialog({ tool, onClose }: RequestDialogProps) {
  const request = useMutation(api.loans.request);
  const { run, isPending, error } = useAction();
  const [startDate, setStartDate] = useState(() => localDay());
  const [endDate, setEndDate] = useState(() => localDay(3));

  // A date input is empty while someone is still typing.
  const hasDates = isValidDay(startDate) && isValidDay(endDate);
  const length = hasDates ? daysBetween(startDate, endDate) : undefined;

  /** Moving the start keeps the length, so the end date never needs fixing. */
  function handleStartChange(nextStart: string) {
    setStartDate(nextStart);
    if (isValidDay(nextStart) && length !== undefined) setEndDate(addDays(nextStart, length));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = String(new FormData(event.currentTarget).get("note"));
    void run(() => request({ toolId: tool.id, startDate, endDate, note }), {
      success: `Request sent to ${tool.ownerName}`,
      onSuccess: onClose,
    });
  }

  return (
    <Dialog title={`Borrow ${tool.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <PillGroup
          label="Loan length"
          options={LENGTHS}
          value={LENGTHS.find(({ value }) => Number(value) === length)?.value}
          onChange={(days) => isValidDay(startDate) && setEndDate(addDays(startDate, Number(days)))}
        />
        <div className="grid grid-cols-2 gap-4">
          <TextField
            label="From"
            type="date"
            value={startDate}
            min={localDay()}
            onChange={(event) => handleStartChange(event.target.value)}
            required
          />
          <TextField
            label="Until"
            type="date"
            value={endDate}
            min={startDate}
            max={isValidDay(startDate) ? addDays(startDate, LIMITS.loanDays) : undefined}
            onChange={(event) => setEndDate(event.target.value)}
            required
          />
        </div>
        <TextArea
          label={`Message to ${tool.ownerName}`}
          isOptional
          name="note"
          rows={2}
          maxLength={LIMITS.loanNote}
          placeholder="What it’s for, and when you could collect it"
        />
        <p aria-live="polite" className="rounded-lg bg-paper px-3 py-2 text-sm">
          {hasDates && <strong className="font-semibold">Bring it back by {formatDay(endDate)}. </strong>}
          {tool.ownerName} decides, and you’ll get an email.
        </p>
        <ErrorNote message={error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Sending…" : "Send request"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
