import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="font-display inline-flex items-center gap-2 text-lg">
      <svg viewBox="0 0 34 20" className="h-5 w-[2.1rem]" fill="none" strokeWidth="4.5" aria-hidden>
        <circle cx="10" cy="10" r="7.5" className="stroke-brand" />
        <circle cx="24" cy="10" r="7.5" className="stroke-tool" />
        {/* Drawn again on top, so the two rings look linked. */}
        <path d="M17.5 10a7.5 7.5 0 0 1-3.75 6.5" className="stroke-brand" />
      </svg>
      LendLoop
    </Link>
  );
}
