import Link from "next/link";

/** The three site concepts, in the order the owner compares them. */
export const SITE_CONCEPTS = [
  { variant: "a", name: "Site plan", after: "BuildOps" },
  { variant: "b", name: "Showroom", after: "ServiceTitan" },
  { variant: "c", name: "Calendar", after: "both" },
] as const;

export type SiteConceptVariant = (typeof SITE_CONCEPTS)[number]["variant"];

/** A floating bar to move between the three concepts while comparing them. Preview only; it goes with the concepts. */
export function ConceptSwitcher({ current }: { current: SiteConceptVariant }) {
  return (
    <nav aria-label="Site concepts" className="fixed inset-x-0 bottom-3 z-[60] flex justify-center px-3">
      <ul className="flex gap-1 rounded-full bg-night/95 p-1 shadow-float backdrop-blur">
        {SITE_CONCEPTS.map((concept) => {
          const isCurrent = concept.variant === current;
          return (
            <li key={concept.variant}>
              <Link
                href={`/concepts/site/${concept.variant}`}
                aria-current={isCurrent ? "page" : undefined}
                className={`flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-colors ${isCurrent ? "bg-surface text-ink" : "text-night-ink hover:text-surface"}`}
              >
                <span className="uppercase">{concept.variant}</span>
                <span className="hidden sm:inline">{concept.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
