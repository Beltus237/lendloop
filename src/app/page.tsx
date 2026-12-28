import { preloadQuery } from "convex/nextjs";
import { api } from "@convex/_generated/api";
import { AuthButton } from "@/components/layout/AuthButton";
import { Logo } from "@/components/layout/Logo";
import { PublicToolList } from "@/components/tools/PublicToolList";

/** The public page. Rendered per request, so the list is never out of date. */
export const dynamic = "force-dynamic";

const STEPS = [
  { title: "List", text: "Add a tool you’re happy to lend. It takes a name, a category, and a line about it." },
  { title: "Ask", text: "Pick your dates. The owner approves and tells you where to collect it." },
  { title: "Return", text: "You get a reminder if you’re late, so nobody has to chase a neighbor." },
];

export default async function HomePage() {
  const preloadedTools = await preloadQuery(api.tools.listPublic, {});

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex h-20 items-center justify-between gap-4">
        <Logo />
        <AuthButton label="Sign in" variant="secondary" />
      </header>
      <main>
        <div className="grid gap-10 pt-6 pb-16 lg:grid-cols-[5fr_6fr] lg:gap-14 lg:pt-12">
          <section className="lg:sticky lg:top-12 lg:self-start">
            <h1 className="font-display text-4xl leading-[1.05] text-balance sm:text-5xl xl:text-6xl">
              Borrow what you need. Lend what you don’t.
            </h1>
            <p className="mt-5 max-w-md text-lg text-muted">
              Your street already owns the drill, the ladder, and the tent. LendLoop shows who’s happy to share.
            </p>
            <div className="mt-8">
              <AuthButton />
            </div>
          </section>
          <PublicToolList preloadedTools={preloadedTools} />
        </div>
        <section aria-labelledby="how" className="border-t border-line py-14">
          <h2 id="how" className="font-display text-2xl">
            How a loan goes around
          </h2>
          <ol className="mt-6 grid gap-8 md:grid-cols-3">
            {STEPS.map(({ title, text }) => (
              <li key={title}>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-1 max-w-sm text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
