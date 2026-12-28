"use client";

import Link from "next/link";
import { useAttention } from "@/hooks/useAttention";
import { count } from "@/lib/text";

/** Tells members what is waiting for them as soon as they arrive. */
export function AttentionNotice() {
  const { toAnswer, toReturn } = useAttention();
  if (toAnswer.length === 0 && toReturn.length === 0) return null;

  return (
    <ul className="mb-6 space-y-2">
      {toReturn.map((loan) => (
        <Notice key={loan.id} tone="bg-danger-soft text-danger" href="/requests" action="See loan">
          {loan.toolName} is overdue. {loan.ownerName} is waiting to get it back.
        </Notice>
      ))}
      {toAnswer.length > 0 && (
        <Notice tone="bg-warn-soft text-warn" href="/incoming" action="Answer now">
          {count(toAnswer.length, "request")} waiting for your answer.
        </Notice>
      )}
    </ul>
  );
}

interface NoticeProps {
  tone: string;
  href: string;
  action: string;
  children: React.ReactNode;
}

function Notice({ tone, href, action, children }: NoticeProps) {
  return (
    <li className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-xl px-4 py-3 text-sm ${tone}`}>
      <span className="font-medium">{children}</span>
      <Link href={href} className="font-semibold underline underline-offset-4">
        {action}
      </Link>
    </li>
  );
}
