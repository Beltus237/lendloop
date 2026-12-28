"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { CloseIcon } from "./icons";

const VISIBLE_MS = 6000;

const ToastContext = createContext<(message: string) => void>(() => {});

/** Returns a function that confirms an action in a short message. */
export const useToast = () => useContext(ToastContext);

/** Shows one message at a time, and reads it out to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string }>();
  const showToast = useCallback((message: string) => setToast({ id: Date.now(), message }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={showToast}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-20 flex justify-center sm:bottom-6"
      >
        {toast && (
          <div
            key={toast.id}
            className="animate-rise pointer-events-auto flex items-center gap-3 rounded-xl bg-ink py-2 pr-2 pl-4 text-sm font-medium text-white shadow-lg"
          >
            {toast.message}
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setToast(undefined)}
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg hover:bg-white/15"
            >
              <CloseIcon className="size-4" />
            </button>
          </div>
        )}
      </div>
    </ToastContext>
  );
}
