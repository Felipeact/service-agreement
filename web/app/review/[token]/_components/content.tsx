import type { ReactNode } from "react";
import { TenantLogoImage } from "@/components/ui/tenant-logo";
import type { PortalView } from "@/application/ports";
import { portalLayout, portalScope, type PortalDecision } from "@/application/use-cases";
import { DEFAULT_LETTERHEAD, letterheadOf, type LetterheadOptions } from "@/domain/agreement/layout";
import { ServiceEquipmentSection, ServiceIncludedSection } from "@/components/agreements/service-scope";
import { VisitScheduleSection } from "@/components/agreements/visit-schedule";
import { buttonClass } from "@/components/ui/button";
import { NEUTRAL_ACCENT, termLine, termsOf, typeFrequencies, visitSchedule, type BlockItem, type IncludedOptions, type LayoutItem, type PriceOptions, type TableItem, type TitleOptions } from "@/domain/agreement";
import { formatTermDate } from "@/domain/agreement/term";
import { contrastText, isAccent, type PortalState } from "@/domain/portal";
import { formatCadExact } from "@/lib/money";
import { DecisionControls } from "./decision-controls";
import type { DecideState } from "./state";
import { ViewRecorder } from "./view-recorder";
import { RichContent } from "./rich-content";

export type ReviewActions = {
  decide: (decision: PortalDecision, reason: string) => Promise<DecideState>;
  record: () => Promise<unknown>;
};

type ReviewViewProps = {
  token: string;
  view: PortalView;
  /** Anything but `unknown`: an unknown link is the not-found page, not this view. */
  state: Exclude<PortalState, "unknown">;
  actions: ReviewActions;
  /** The public address of the contractor's logo, `null` when it has none. */
  logoUrl?: string | null;
  /** The public address of each picture the version's designed page draws, by upload key. */
  imageUrls?: Record<string, string>;
};

const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Vancouver" });

const panel = "overflow-hidden rounded-panel border border-hairline bg-surface shadow-card";
const heading = "border-b border-hairline px-4 py-3 text-[15px] font-semibold tracking-tight";

const DECIDED = {
  accepted: "You accepted this agreement",
  refused: "You refused this agreement",
  changes_requested: "You asked for changes",
} as const;

function Message({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "notice" }) {
  const colours = tone === "notice" ? "border-transparent bg-attention-bg text-attention-fg" : "border-hairline bg-surface text-ink";
  return (
    <div role="status" className={`flex flex-col gap-1 rounded-panel border px-4 py-3 text-body-md font-medium ${colours}`}>
      {children}
    </div>
  );
}

function Phone({ phone }: { phone: string | null }) {
  if (!phone) return null;
  return (
    <p className="text-body-md font-normal">
      {"Phone "}
      <a href={`tel:${phone}`} className="inline-flex min-h-11 items-center font-semibold underline lg:min-h-0">
        {phone}
      </a>
    </p>
  );
}

const INDENT_CLASS = ["", "ml-4", "ml-8", "ml-12"] as const;
const ALIGN_CLASS = { left: "text-left", center: "text-center", right: "text-right" } as const;

/** A free-text table of the template, with the header row in the company's accent colour when it has one. */
function TemplateTable({ item }: { item: TableItem }) {
  const head = item.header ? item.rows[0] : undefined;
  const body = item.header ? item.rows.slice(1) : item.rows;
  return (
    <div className="overflow-x-auto rounded-panel border border-hairline bg-surface shadow-card">
      <table className="w-full min-w-[320px] text-left text-body-md">
        {head && (
          <thead className="border-b border-hairline bg-ground">
            <tr>
              {head.map((cell, column) => (
                <th key={column} scope="col" className="px-4 py-2 text-body-md font-semibold">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody className="divide-y divide-hairline">
          {body.map((row, index) => (
            <tr key={index}>
              {row.map((cell, column) => (
                <td key={column} className="px-4 py-2.5 align-top break-words">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const blockStyleClass = (style: BlockItem["style"]) => [style?.align ? ALIGN_CLASS[style.align] : "", style?.bold ? "font-bold" : "", style?.italic ? "italic" : ""].filter(Boolean).join(" ");

/** The template's text blocks as plain paragraphs, headings in the section-heading size (level 1 larger): the same blocks the PDF draws. */
function TemplateText({ label, blocks }: { label: string; blocks: BlockItem[] }) {
  if (blocks.length === 0) return null;
  return (
    <section aria-label={label} className="flex flex-col gap-2">
      {blocks.map((block, index) => {
        const indent = INDENT_CLASS[block.indent ?? 0];
        return block.type === "heading" ? (
          <h2 key={index} className={`${block.level === 1 ? "text-[18px] font-bold" : "text-[15px] font-semibold"} break-words ${indent} ${blockStyleClass(block.style)}`.trim()}>
            {block.text}
          </h2>
        ) : (
          <p key={index} className={`text-body-md break-words whitespace-pre-line ${indent} ${blockStyleClass(block.style)}`.trim()}>
            {block.text}
          </p>
        );
      })}
    </section>
  );
}

const DEFAULT_COLUMNS = { description: "Description", visits: "Visits per year", perVisit: "Per visit", perYear: "Per year", total: "Total per year" };

/** What the customer reads: the version's layout in its order (text, service lines, schedule, scope, terms). Every state with content shows this. */
function Content({ view, accent, logoUrl, imageUrls }: { view: PortalView; accent: string; logoUrl: string | null; imageUrls: Record<string, string> }) {
  const terms = view.terms ? termsOf(view.terms, view.term.months) : [];
  const scope = portalScope(view);
  const types = scope.source === "not_recorded" ? [] : scope.types;
  const { layout } = portalLayout(view);
  const lastSection = layout.reduce((last, item, index) => (item.kind === "section" ? index : last), -1);
  const firstSection = layout.findIndex((item) => item.kind === "section");
  const scopeProps = { scope, siteId: "", canAddEquipment: false, words: view.tenant?.words };

  const drawSection = (item: Extract<LayoutItem, { kind: "section" }>, key: number) => {
    switch (item.key) {
      case "price": {
        const options: PriceOptions = item.options ?? {};
        const columns = options.columns ?? DEFAULT_COLUMNS;
        const title = options.title ?? "Service lines";
        return (
          <section key={key} aria-label={title} className={panel}>
            <h2 className={heading}>{title}</h2>
            <div
              data-line-head
              className="hidden gap-x-3 border-b border-hairline px-4 py-2 text-label-sm font-medium text-ink-2 md:grid md:grid-cols-[minmax(0,3fr)_6rem_8rem_8rem]"
            >
              <span>{columns.description}</span>
              <span>{columns.visits}</span>
              <span className="text-right">{columns.perVisit}</span>
              <span className="text-right">{columns.perYear}</span>
            </div>
            <ul className="divide-y divide-hairline">
              {view.lines.map((line, index) => (
                <li key={index} className="grid gap-x-3 gap-y-0.5 px-4 py-3 text-body-md md:grid-cols-[minmax(0,3fr)_6rem_8rem_8rem]">
                  <span className="font-medium break-words">{line.description}</span>
                  <span className="text-ink-2 md:text-ink">
                    {options.visitsFormat === "times_per_year"
                      ? `${line.visitsPerYear} ${line.visitsPerYear === 1 ? "time" : "times"} per year`
                      : `${line.visitsPerYear} ${line.visitsPerYear === 1 ? "visit" : "visits"} per year`}
                  </span>
                  <span className="text-ink-2 md:text-right md:text-ink">{`${formatCadExact(line.costPerVisitCents)} per visit`}</span>
                  <span className="font-medium md:text-right">{formatCadExact(line.annualCents)}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-hairline px-4 py-3">
              <p className="text-[15px] font-semibold">
                {columns.total} <span>{formatCadExact(view.annualCents)}</span>
              </p>
              <p className="text-label-sm text-ink-2">before tax</p>
            </div>
          </section>
        );
      }
      case "schedule": {
        const options: TitleOptions = item.options ?? {};
        return <VisitScheduleSection key={key} schedule={visitSchedule(view.lines, types)} title={options.title} />;
      }
      case "included": {
        const options: IncludedOptions = item.options ?? {};
        return (
          <ServiceIncludedSection
            key={key}
            {...scopeProps}
            title={options.title}
            showFrequency={options.showFrequency}
            uppercase={options.uppercase}
            frequencies={options.showFrequency ? typeFrequencies(view.lines, types) : undefined}
          />
        );
      }
      case "equipment": {
        const options: TitleOptions = item.options ?? {};
        return <ServiceEquipmentSection key={key} {...scopeProps} title={options.title} />;
      }
      case "terms":
        return (
          terms.length > 0 && (
            <section key={key} aria-label="Terms" className={panel}>
              <h2 className={heading}>Terms</h2>
              <dl className="divide-y divide-hairline">
                {terms.map((term) => (
                  <div key={term.label} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 px-4 py-2.5 text-body-md">
                    <dt className="text-ink-2">{term.label}</dt>
                    <dd className="font-medium">{term.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )
        );
      default:
        return null;
    }
  };

  // Consecutive text blocks are one run: before the first section it is the introduction, after the last the closing text.
  const out: ReactNode[] = [];
  let run: BlockItem[] = [];
  let runStart = 0;
  const flush = () => {
    if (run.length === 0) return;
    const label = firstSection === -1 || runStart < firstSection ? "Introduction" : runStart > lastSection ? "Closing text" : "Text";
    out.push(<TemplateText key={`text-${runStart}`} label={label} blocks={run} />);
    run = [];
  };
  layout.forEach((item, index) => {
    if (item.kind === "block") {
      if (run.length === 0) runStart = index;
      run.push(item);
      return;
    }
    flush();
    if (item.kind === "rich") {
      out.push(<RichContent key={`rich-${index}`} nodes={item.nodes} accent={accent} imageUrls={imageUrls} logoUrl={logoUrl} tenantName={view.tenant?.name ?? ""} />);
      return;
    }
    out.push(item.kind === "table" ? <TemplateTable key={`table-${index}`} item={item} /> : drawSection(item, index));
  });
  flush();
  return <>{out}</>;
}

/**
 * The customer's page for one link, branded as the contractor and naming no one else (customer-portal AC 8 to 17).
 * A state with no content shows only its message.
 */
/** The version's designed header (schema 3), `null` for none; `undefined` for a version that draws the letterhead, or cannot be read. */
function designedHeader(view: PortalView) {
  try {
    return portalLayout(view).header;
  } catch {
    return undefined;
  }
}

/** The letterhead the version's template asks for; a version whose template cannot be read keeps the default header. */
function headerOf(view: PortalView): LetterheadOptions {
  try {
    return letterheadOf(portalLayout(view).doc);
  } catch {
    return DEFAULT_LETTERHEAD;
  }
}

export function ReviewView({ token, view, state, actions, logoUrl = null, imageUrls = {} }: ReviewViewProps) {
  const tenantName = view.tenant?.name ?? "the company";
  const accent = view.tenant?.accent && isAccent(view.tenant.accent) ? view.tenant.accent : NEUTRAL_ACCENT;
  const primary = { backgroundColor: accent, color: contrastText(accent) };
  const phone = view.tenant?.phone ?? null;
  const decision = view.decision;
  const showsContent = state === "open" || state === "decided" || state === "superseded";
  const header = headerOf(view);
  const designed = designedHeader(view);

  let message: ReactNode = null;
  if (state === "replaced") {
    message = (
      <Message>
        <p>{`This link has been replaced. Ask ${tenantName} for the new one.`}</p>
        <Phone phone={phone} />
      </Message>
    );
  } else if (state === "withdrawn" || state === "expired") {
    message = (
      <Message>
        <p>{state === "withdrawn" ? `${tenantName} withdrawn this agreement.` : "This agreement has expired."}</p>
        <Phone phone={phone} />
      </Message>
    );
  } else if (state === "superseded") {
    message = <Message tone="notice">{`A newer version of this agreement was sent. Ask ${tenantName} for its link.`}</Message>;
  } else if (state === "decided" && decision) {
    message = (
      <Message>
        <p>{`${DECIDED[decision.status]} on ${date.format(decision.decidedAt)}.`}</p>
        {decision.reason && <p className="font-normal break-words whitespace-pre-line">{`Your reason: ${decision.reason}`}</p>}
      </Message>
    );
  }

  return (
    <div className="min-h-dvh bg-ground">
      <header className="border-b border-hairline bg-surface">
        {designed !== undefined ? (
          <div data-designed-header className="mx-auto max-w-[760px] px-4 py-4">
            {/* The tenant designed this header, or chose none: then the page still says who sent it. */}
            {designed === null ? <p className="text-[18px] font-bold break-words">{tenantName}</p> : <RichContent nodes={designed} accent={accent} imageUrls={imageUrls} logoUrl={logoUrl} tenantName={tenantName} bare />}
          </div>
        ) : (
        <div className={`mx-auto flex max-w-[760px] flex-col gap-0.5 px-4 py-4 ${header.align === "center" ? "items-center text-center" : ""}`}>
          {logoUrl && header.logo && <TenantLogoImage src={logoUrl} name={tenantName} size={header.logoSize} centered={header.align === "center"} />}
          {header.name && <p className="text-[18px] font-bold break-words">{tenantName}</p>}
          {header.address && view.tenant?.address && <p className="text-body-md text-ink-2">{view.tenant.address}</p>}
          {header.phone && view.tenant?.phone && <p className="text-body-md text-ink-2">{view.tenant.phone}</p>}
        </div>
        )}
      </header>
      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 py-6">
        {showsContent ? (
          <div className="flex flex-col gap-2">
            <h1 className="text-[22px] leading-tight font-bold">{`Agreement ${view.agreement.number}`}</h1>
            <div data-accent-rule="" style={{ backgroundColor: accent }} className="h-1 w-16 rounded-full" />
            <p className="text-body-md text-ink-2">{`Version ${view.link.versionNo} · ${view.customer.name} · ${view.site.name}`}</p>
            {/* A link always shows a frozen version (term-dates AC 18, 19). */}
            <p data-term className="text-body-md text-ink-2">
              {termLine(view.term, false)}
            </p>
            {state === "open" && view.validUntil && (
              <p className="text-body-md text-ink-2">Valid until {formatTermDate(view.validUntil)}</p>
            )}
          </div>
        ) : (
          <h1 className="sr-only">Agreement</h1>
        )}
        {message}
        {showsContent && <Content view={view} accent={accent} logoUrl={logoUrl} imageUrls={imageUrls} />}
        {state === "open" && (
          <section aria-label="Your answer" className={`${panel} flex flex-col gap-3 px-4 py-4`}>
            <h2 className="text-[15px] font-semibold">Your answer</h2>
            <DecisionControls tenantName={tenantName} primary={primary} decide={actions.decide} />
          </section>
        )}
        {showsContent && (
          <div>
            <a href={`/review/${token}/pdf`} className={buttonClass("secondary", "w-full sm:w-auto")}>
              Download PDF
            </a>
          </div>
        )}
        {showsContent && <ViewRecorder record={actions.record} />}
      </main>
    </div>
  );
}
