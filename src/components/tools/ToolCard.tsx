import type { FunctionReturnType } from "convex/server";
import type { ReactNode } from "react";
import type { api } from "@convex/_generated/api";
import { Badge } from "@/components/ui/Badge";
import { formatDay, localDay } from "@/lib/dates";
import { sentenceCase } from "@/lib/text";
import { ToolArt } from "./ToolArt";

type Listing = FunctionReturnType<typeof api.tools.listMine>[number];

interface ToolCardProps {
  tool: Listing;
  owner?: { name: string; isTrusted: boolean };
  /** Buttons that fit the page the card is on. */
  children?: ReactNode;
}

export function ToolCard({ tool, owner, children }: ToolCardProps) {
  return (
    <li className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="board flex h-32 items-center justify-center">
        <ToolArt
          isOut={!tool.isAvailable}
          className="size-20 origin-top transition-transform duration-300 motion-safe:group-hover:rotate-6"
        />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 text-lg leading-snug font-bold break-words">{tool.name}</h2>
          <Badge tone={tool.isAvailable ? "good" : "neutral"}>{tool.isAvailable ? "Available" : "On loan"}</Badge>
        </div>
        <p className="mt-1 text-sm text-muted">
          {sentenceCase(tool.category)}, {tool.condition}
        </p>
        <p className="mt-3 text-sm break-words">{tool.description}</p>
        <div className="mt-auto space-y-4 pt-4">
          {owner && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
              From {owner.name}
              {owner.isTrusted && <TrustedBadge />}
            </p>
          )}
          {/* A date in the past says nothing useful about when the tool is free. */}
          {tool.dueBack && tool.dueBack >= localDay() && (
            <p className="text-sm font-medium">Due back {formatDay(tool.dueBack)}</p>
          )}
          {children && <div className="flex flex-wrap gap-2">{children}</div>}
        </div>
      </div>
    </li>
  );
}

export function TrustedBadge() {
  return <Badge tone="good">Trusted Lender</Badge>;
}
