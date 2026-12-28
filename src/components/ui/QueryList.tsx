import type { ReactNode } from "react";

const LAYOUTS = {
  cards: { list: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3", placeholder: "h-80 rounded-2xl" },
  rows: { list: "space-y-3", placeholder: "h-28 rounded-2xl" },
  table: { list: "divide-y divide-line rounded-2xl border border-line bg-surface", placeholder: "h-16" },
} as const;

interface QueryListProps<Item> {
  /** The result of useQuery: undefined while loading. */
  items: Item[] | undefined;
  layout: keyof typeof LAYOUTS;
  /** Shown when there is nothing to list. */
  empty: ReactNode;
  children: (item: Item) => ReactNode;
}

/** Gives every list the same loading and empty states. */
export function QueryList<Item>({ items, layout, empty, children }: QueryListProps<Item>) {
  const { list, placeholder } = LAYOUTS[layout];
  if (!items) {
    return (
      <div role="status" aria-label="Loading" className={list}>
        {[1, 2, 3].map((key) => (
          <div key={key} className={`bg-line/60 motion-safe:animate-pulse ${placeholder}`} />
        ))}
      </div>
    );
  }
  if (items.length === 0) return empty;
  return <ul className={list}>{items.map(children)}</ul>;
}
