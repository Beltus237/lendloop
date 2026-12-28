"use client";

import { useState } from "react";
import { Button } from "./Button";

interface ConfirmButtonProps {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
}

/** A button for actions that can't be undone: the first click only asks. */
export function ConfirmButton({ label, confirmLabel, onConfirm, disabled }: ConfirmButtonProps) {
  const [isAsking, setIsAsking] = useState(false);

  if (!isAsking) {
    return (
      <Button variant="secondary" disabled={disabled} onClick={() => setIsAsking(true)}>
        {label}
      </Button>
    );
  }
  return (
    <span className="inline-flex gap-2">
      <Button
        variant="danger"
        autoFocus
        disabled={disabled}
        onClick={() => {
          setIsAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
      <Button variant="secondary" onClick={() => setIsAsking(false)}>
        Go back
      </Button>
    </span>
  );
}
