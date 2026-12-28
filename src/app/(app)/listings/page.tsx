"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { RemoveToolButton } from "@/components/tools/RemoveToolButton";
import { ToolArt } from "@/components/tools/ToolArt";
import { ToolCard } from "@/components/tools/ToolCard";
import { ToolFormDialog } from "@/components/tools/ToolFormDialog";
import { Button, buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PlusIcon } from "@/components/ui/icons";
import { QueryList } from "@/components/ui/QueryList";

type Tool = FunctionReturnType<typeof api.tools.listMine>[number];

export default function ListingsPage() {
  const tools = useQuery(api.tools.listMine, {});
  /** The tool being edited, "new" for a new one, or undefined when closed. */
  const [editing, setEditing] = useState<Tool | "new">();

  const listButton = (
    <Button onClick={() => setEditing("new")}>
      <PlusIcon />
      List a tool
    </Button>
  );

  return (
    <>
      <PageHeader
        title="My listings"
        description="Tools you are willing to lend."
        action={tools && tools.length > 0 && listButton}
      />
      <QueryList
        items={tools}
        layout="cards"
        empty={
          <EmptyState art={<ToolArt isOut />} title="Hang up your first tool" action={listButton}>
            Think of something you use twice a year. You approve every request yourself.
          </EmptyState>
        }
      >
        {(tool) => (
          <ToolCard key={tool.id} tool={tool}>
            <Button variant="secondary" onClick={() => setEditing(tool)}>
              Edit
            </Button>
            {/* A tool on loan can't be deleted, so the card offers the step before that. */}
            {tool.isAvailable ? (
              <RemoveToolButton toolId={tool.id} label="Delete" />
            ) : (
              <Link href="/incoming" className={buttonStyles("secondary")}>
                See loan
              </Link>
            )}
          </ToolCard>
        )}
      </QueryList>
      {editing && (
        <ToolFormDialog tool={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />
      )}
    </>
  );
}
