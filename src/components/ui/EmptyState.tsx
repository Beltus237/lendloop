import type { ReactNode } from "react";

interface EmptyStateProps {
  art: ReactNode;
  title: string;
  /** What this place is for, or how to fill it. */
  children: ReactNode;
  action?: ReactNode;
}

/** An empty list is a chance to show the next step, not a dead end. */
export function EmptyState({ art, title, children, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-line bg-surface px-6 py-12 text-center">
      <div className="board mb-5 rounded-2xl p-4">{art}</div>
      <h2 className="font-display text-lg">{title}</h2>
      <p className="mt-1 max-w-sm text-muted">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
