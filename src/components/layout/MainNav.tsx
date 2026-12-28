"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GridIcon, InboxIcon, SendIcon, ShieldIcon, TagIcon } from "@/components/ui/icons";
import { useAttention } from "@/hooks/useAttention";

/**
 * One menu with two shapes: links in the header on wide screens, and a tab bar
 * within reach of a thumb on phones. Badges show what is waiting for the user.
 */
export function MainNav({ isReady, isAdmin }: { isReady: boolean; isAdmin: boolean }) {
  const pathname = usePathname();
  const { toAnswer, toReturn } = useAttention(isReady);

  const links = [
    { href: "/tools", label: "All tools", shortLabel: "Tools", Icon: GridIcon },
    { href: "/listings", label: "My listings", shortLabel: "Listings", Icon: TagIcon },
    { href: "/requests", label: "My requests", shortLabel: "Requests", Icon: SendIcon, waiting: toReturn.length, hint: "overdue" },
    { href: "/incoming", label: "Incoming requests", shortLabel: "Incoming", Icon: InboxIcon, waiting: toAnswer.length, hint: "to answer" },
    ...(isAdmin ? [{ href: "/admin", label: "Admin", shortLabel: "Admin", Icon: ShieldIcon }] : []),
  ];

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:static md:gap-1 md:border-0 md:pb-0"
    >
      {links.map(({ href, label, shortLabel, Icon, waiting = 0, hint }) => {
        const isCurrent = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={isCurrent ? "page" : undefined}
            className={`relative flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium md:min-h-10 md:flex-none md:flex-row md:gap-2 md:rounded-lg md:px-3 md:text-sm md:whitespace-nowrap ${
              isCurrent ? "text-brand md:bg-brand-soft" : "text-muted hover:text-ink"
            }`}
          >
            <Icon className="size-5 md:hidden" />
            <span className="md:hidden">{shortLabel}</span>
            <span className="hidden md:inline">{label}</span>
            {waiting > 0 && (
              <span className="absolute top-1.5 left-1/2 ml-2 min-w-5 rounded-full bg-tool px-1.5 text-center text-xs leading-5 font-bold text-ink md:static md:ml-0">
                {waiting}
                <span className="sr-only"> {hint}</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
