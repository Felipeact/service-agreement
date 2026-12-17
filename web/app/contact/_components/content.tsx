import { HOSTING_DATABASE } from "@/components/site/content";
import { CONTACT_MAILBOXES } from "@/components/site/company-copy";
import { ActionLink, Band, Heading, PageOpening, SitePage, Wrap } from "@/components/site/sheet/blocks";
import { StaggerItem, StaggerList } from "@/components/site/sheet/effects";

/** The contact page (`/contact`): the three mailboxes and the way back in for members. */
export function Content() {
  return (
    <SitePage>
      <PageOpening title="Talk to us" text="Questions about a trade, a list you quote from, or the legal side of e-signature? Write to us and a person answers." />
      <Band tone="surface" label="Email">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-16">
          <div className="flex flex-col gap-6">
            <Heading title="Email" text="Tell us your trade, roughly how many agreements you run, and what you quote from today." />
            <StaggerList className="flex flex-col border-t-2 border-ink">
              {CONTACT_MAILBOXES.map((mailbox) => (
                <StaggerItem key={mailbox.address} className="flex flex-col gap-1 border-b border-line-strong py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
                  <a href={`mailto:${mailbox.address}`} className="inline-flex min-h-11 w-fit items-center bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_2px] bg-bottom-left bg-no-repeat text-[20px] font-bold tracking-[-0.02em] break-all text-action transition-[background-size] duration-300 hover:bg-[length:100%_2px] focus-visible:bg-[length:100%_2px] sm:text-[22px]">
                    {mailbox.address}
                  </a>
                  <p className="max-w-[36ch] text-[15px] text-ink-nav sm:text-right">{mailbox.purpose}</p>
                </StaggerItem>
              ))}
            </StaggerList>
          </div>
          <div className="flex h-fit flex-col gap-3 rounded-panel border border-hairline bg-ground p-8">
            <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">Already a member?</h2>
            <p className="text-[15px] leading-relaxed text-ink-nav">Sign in from the top of any page. A sign-in link is emailed to you, so there is no password to remember.</p>
            <ActionLink href="/login" tone="outline">
              Go to the sign-in page
            </ActionLink>
          </div>
        </div>
      </Band>
      <section aria-label="Where your data is kept" className="border-t border-hairline bg-surface">
        <Wrap className="py-8 text-body-md text-ink-2">{HOSTING_DATABASE}</Wrap>
      </section>
    </SitePage>
  );
}
