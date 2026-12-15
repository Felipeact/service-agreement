import { TRADE_PAGES } from "@/components/site/content";
import { ActionLink, ClosingBand, PageOpening, SitePage } from "@/components/site/sheet/blocks";
import { InkFill, StaggerItem, StaggerList } from "@/components/site/sheet/effects";
import { Settle } from "@/components/site/sheet/motion";

/** The trades page (`/trades`): each trade a drawing on the sheet, its name set large, its starter pack beside it. */
export function Content() {
  return (
    <SitePage>
      <PageOpening title="Set up for the work you already do" text="Pick every trade you work in when you register. Each comes with its own types, checklists and visit months, and anything else is drafted with you.">
        <ActionLink href="/register">Get started</ActionLink>
      </PageOpening>
      <nav aria-label="Trades" className="sticky top-16 z-10 border-b border-hairline bg-surface/95 backdrop-blur">
        <ul className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {TRADE_PAGES.map((trade) => (
            <li key={trade.code} className="shrink-0">
              <a href={`#${trade.code}`} className="inline-flex min-h-12 items-center px-3 text-body-md font-semibold text-ink-nav hover:text-ink">
                {trade.name}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {TRADE_PAGES.map((trade, index) => (
        <section key={trade.code} id={trade.code} aria-labelledby={`${trade.code}-title`} className={`scroll-mt-28 ${index % 2 === 0 ? "bg-surface" : "bg-ground"}`}>
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16 lg:px-8 lg:py-24">
            <Settle className="flex flex-col gap-5">
              <span className={`w-fit rounded-full px-3 py-1 text-body-md font-semibold ${trade.code === "other" ? "bg-board text-ink-2" : "bg-pill-completed text-pill-completed-ink"}`}>{trade.status}</span>
              <InkFill id={`${trade.code}-title`} text={trade.name} className="text-[44px] leading-[0.95] font-extrabold tracking-[-0.045em] sm:text-[64px] lg:text-[80px]" />
              <p className="max-w-[52ch] text-[17px] leading-relaxed text-ink-nav">{trade.blurb}</p>
            </Settle>
            <Settle className="flex flex-col gap-4 self-end" delay={0.15}>
              <p className="text-body-md font-semibold text-ink">{trade.count ? `${trade.count}, for example` : "For example"}</p>
              <StaggerList className="flex flex-col border-t-2 border-ink">
                {trade.items.map((item) => (
                  <StaggerItem key={item} className="border-b border-line-strong py-3 text-[17px] font-semibold">
                    {item}
                  </StaggerItem>
                ))}
              </StaggerList>
            </Settle>
          </div>
        </section>
      ))}
      <ClosingBand title="Work in more than one trade? Pick them all." text="Your workspace is set up for every trade you choose when you register." />
    </SitePage>
  );
}
