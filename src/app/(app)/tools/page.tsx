"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { ToolCategory } from "@convex/lib/constants";
import { AttentionNotice } from "@/components/layout/AttentionNotice";
import { PageHeader } from "@/components/layout/PageHeader";
import { RequestDialog } from "@/components/loans/RequestDialog";
import { CategoryFilter } from "@/components/tools/CategoryFilter";
import { ToolArt } from "@/components/tools/ToolArt";
import { ToolCard } from "@/components/tools/ToolCard";
import { Button, buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchIcon } from "@/components/ui/icons";
import { QueryList } from "@/components/ui/QueryList";
import { count } from "@/lib/text";

type Tool = FunctionReturnType<typeof api.tools.list>[number];

export default function ToolsPage() {
  const [category, setCategory] = useState<ToolCategory>();
  const [search, setSearch] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [selected, setSelected] = useState<Tool>();
  const tools = useQuery(api.tools.list, { category });

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = tools
    ?.filter((tool) => !onlyAvailable || tool.isAvailable)
    .filter((tool) => {
      const text = `${tool.name} ${tool.description} ${tool.category}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    // What can be borrowed now comes first; the newest stay on top within each part.
    .sort((a, b) => Number(b.isAvailable) - Number(a.isAvailable));
  const isFiltered = Boolean(category || words.length || onlyAvailable);

  function clearFilters() {
    setCategory(undefined);
    setSearch("");
    setOnlyAvailable(false);
  }

  return (
    <>
      <AttentionNotice />
      <PageHeader title="All tools" description="Find something your neighbors are happy to lend." />
      <div className="mb-6 space-y-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="relative min-w-0 flex-1 basis-64">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              aria-label="Search tools"
              placeholder="Search tools"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="min-h-12 w-full rounded-xl border border-control bg-surface pr-4 pl-11 text-base placeholder:text-muted"
            />
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(event) => setOnlyAvailable(event.target.checked)}
              className="size-5 cursor-pointer accent-brand"
            />
            Available now
          </label>
        </div>
        <CategoryFilter value={category} onChange={setCategory} />
        <p role="status" className="text-sm text-muted">
          {matches && matches.length > 0 && count(matches.length, "tool")}
        </p>
      </div>
      <QueryList
        items={matches}
        layout="cards"
        empty={isFiltered ? <NoMatches onClear={clearFilters} /> : <EmptyBoard />}
      >
        {(tool) => (
          <ToolCard
            key={tool.id}
            tool={tool}
            owner={{ name: tool.isMine ? "you" : tool.ownerName, isTrusted: tool.isTrustedLender }}
          >
            <ToolAction tool={tool} onRequest={() => setSelected(tool)} />
          </ToolCard>
        )}
      </QueryList>
      {selected && <RequestDialog tool={selected} onClose={() => setSelected(undefined)} />}
    </>
  );
}

/** The next step for this tool, or nothing when there is none. */
function ToolAction({ tool, onRequest }: { tool: Tool; onRequest: () => void }) {
  if (tool.isMine) {
    return (
      <Link href="/listings" className={`${buttonStyles("secondary")} w-full`}>
        Manage listing
      </Link>
    );
  }
  if (tool.isRequestedByMe) {
    return (
      <Link href="/requests" className={`${buttonStyles("secondary")} w-full`}>
        Requested, see status
      </Link>
    );
  }
  if (!tool.isAvailable) return null;
  return (
    <Button className="w-full" onClick={onRequest}>
      Request to borrow
    </Button>
  );
}

function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <EmptyState
      art={<ToolArt isOut />}
      title="No tools match"
      action={
        <Button variant="secondary" onClick={onClear}>
          Clear filters
        </Button>
      }
    >
      Try another word or category.
    </EmptyState>
  );
}

function EmptyBoard() {
  return (
    <EmptyState
      art={<ToolArt isOut />}
      title="The board is empty"
      action={
        <Link href="/listings" className={buttonStyles()}>
          List the first tool
        </Link>
      }
    >
      Someone has to go first. Neighbors can ask for your tool, and you decide who gets it.
    </EmptyState>
  );
}
