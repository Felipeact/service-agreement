import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ConceptSitePlan } from "./_components/concept-a-site-plan";
import { ConceptShowroom } from "./_components/concept-b-showroom";
import { ConceptCalendar } from "./_components/concept-c-calendar";
import { ConceptSwitcher, SITE_CONCEPTS, type SiteConceptVariant } from "./_components/concept-switcher";

const CONCEPTS: Record<SiteConceptVariant, () => React.JSX.Element> = { a: ConceptSitePlan, b: ConceptShowroom, c: ConceptCalendar };

export const metadata: Metadata = { title: "Site concept", robots: { index: false } };

export function generateStaticParams() {
  return SITE_CONCEPTS.map(({ variant }) => ({ variant }));
}

type Params = PageProps<"/concepts/site/[variant]">["params"];

/** Reads the variant and draws that concept with the switcher. Awaits `params`, so it sits inside `<Suspense>`. */
async function ConceptForParams({ params }: { params: Params }) {
  const { variant } = await params;
  if (!(variant in CONCEPTS)) notFound();
  const Concept = CONCEPTS[variant as SiteConceptVariant];
  return (
    <>
      <Concept />
      <ConceptSwitcher current={variant as SiteConceptVariant} />
    </>
  );
}

/**
 * Preview of three full home-page designs for the owner to choose from: /concepts/site/a (after BuildOps),
 * /concepts/site/b (after ServiceTitan), /concepts/site/c (both). Public, not indexed, no data. Removed once one is chosen.
 */
export default function SiteConceptPage({ params }: PageProps<"/concepts/site/[variant]">) {
  return (
    <Suspense fallback={null}>
      <ConceptForParams params={params} />
    </Suspense>
  );
}
