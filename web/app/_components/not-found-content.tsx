import Link from "next/link";
import { ActionLink, PageOpening, SitePage, Wrap } from "@/components/site/sheet/blocks";
import { StaggerItem, StaggerList } from "@/components/site/sheet/effects";

/** Where a lost visitor most likely meant to go, with what each page is for. */
const WAYS = [
  { href: "/platform", title: "Platform", text: "Everything a maintenance contract runs on." },
  { href: "/demo", title: "Demo", text: "A deal moving from the list to the signature." },
  { href: "/pricing", title: "Pricing", text: "Plans in Canadian dollars." },
  { href: "/modules/technical-reports", title: "Field Reports", text: "Service reports finished on site." },
  { href: "/contact", title: "Contact", text: "Write to us and a person answers." },
] as const;

/** The public 404: the Night opening says what happened, then the pages a visitor most likely wanted. */
export function Content() {
  return (
    <SitePage>
      <PageOpening title="There is no page at this address." text="The link may be old, or the address may have a typo. Start again from the home page, or pick one of the pages below.">
        <ActionLink href="/">Back to the home page</ActionLink>
        <ActionLink href="/login" tone="ghost">
          Go to the sign-in page
        </ActionLink>
      </PageOpening>
      <section aria-label="Pages to try" className="bg-surface">
        <Wrap className="py-16 lg:py-20">
          <StaggerList className="grid gap-x-10 border-t-2 border-ink sm:grid-cols-2 lg:grid-cols-3">
            {WAYS.map((way) => (
              <StaggerItem key={way.href} className="border-b border-line-strong">
                <Link href={way.href} className="flex min-h-11 flex-col gap-1 py-5 hover:text-action">
                  <span className="text-[20px] font-bold tracking-[-0.02em]">{way.title}</span>
                  <span className="text-[15px] text-ink-nav">{way.text}</span>
                </Link>
              </StaggerItem>
            ))}
          </StaggerList>
        </Wrap>
      </section>
    </SitePage>
  );
}
