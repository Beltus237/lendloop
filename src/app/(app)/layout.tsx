import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";

/**
 * Sends signed-out visitors to the public page. This only decides what to
 * show: the data itself is protected by the Convex functions.
 */
export default async function SignedInLayout({ children }: { children: ReactNode }) {
  const { userId } = await auth();
  if (!userId) redirect("/");
  return <AppShell>{children}</AppShell>;
}
