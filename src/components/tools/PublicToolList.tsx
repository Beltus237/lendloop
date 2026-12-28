"use client";

import { usePreloadedQuery, type Preloaded } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { Button } from "@/components/ui/Button";
import { count, sentenceCase } from "@/lib/text";
import { ToolArt } from "./ToolArt";

/** Fills whole rows in both layouts, with one spot kept free for the visitor. */
const FIRST_TOOLS = 11;

/** The board. Rendered on the server first, then kept up to date in the browser. */
export function PublicToolList({ preloadedTools }: { preloadedTools: Preloaded<typeof api.tools.listPublic> }) {
  const tools = usePreloadedQuery(preloadedTools);
  const [showsAll, setShowsAll] = useState(false);
  const visible = showsAll ? tools : tools.slice(0, FIRST_TOOLS);

  return (
    <section aria-labelledby="available" className="board rounded-3xl p-5 text-white sm:p-8">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="available" className="font-display text-xl">
          Available right now
        </h2>
        <p className="text-sm">{tools.length === 0 ? "The board is empty" : count(tools.length, "tool")}</p>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3">
        {/* The public query returns no ids on purpose, so the position is the key. */}
        {visible.map(({ name, category }, index) => (
          <li key={index} className="group flex min-w-0 flex-col items-center text-center">
            <ToolArt
              className="size-20 origin-top transition-transform duration-300 motion-safe:group-hover:rotate-6"
            />
            <span className="mt-3 line-clamp-2 max-w-full font-semibold break-words">{name}</span>
            <span className="text-sm text-white/85">{sentenceCase(category)}</span>
          </li>
        ))}
        <li className="flex flex-col items-center text-center">
          <ToolArt isOut className="size-20" />
          <span className="mt-3 font-semibold">Room for yours</span>
          <span className="text-sm text-white/85">Sign in to list a tool</span>
        </li>
      </ul>
      {tools.length > visible.length && (
        <div className="mt-8 text-center">
          <Button variant="onBoard" onClick={() => setShowsAll(true)}>
            Show all {tools.length} tools
          </Button>
        </div>
      )}
    </section>
  );
}
