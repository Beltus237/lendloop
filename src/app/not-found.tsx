import Link from "next/link";
import { ToolArt } from "@/components/tools/ToolArt";
import { buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-24">
      <EmptyState
        art={<ToolArt isOut />}
        title="Nothing hangs here"
        action={
          <Link href="/" className={buttonStyles()}>
            Go to the start page
          </Link>
        }
      >
        This page doesn’t exist, or it has moved.
      </EmptyState>
    </main>
  );
}
