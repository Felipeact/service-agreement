import Link from "next/link";
import type { CSSProperties } from "react";
import { Icon } from "@/components/ui/icons";
import { StatusPill } from "@/components/ui/status-pill";
import { followUpLabel, isClosedStage } from "@/domain/pipeline";
import { formatCad } from "@/lib/money";
import type { PipelineCard } from "@/application/ports";
import { ageLabel, ageShort } from "@/lib/age";

/**
 * One agreement: its number and its age beside a clock, then the site, the customer, any pills that
 * need the estimator (and a follow-up once the deal has sat past its stage's threshold), and the money with a chevron.
 * A closed deal recedes: a medium-weight title and a grey amount.
 */
export function KanbanCard({ card, index = 0 }: { card: PipelineCard; index?: number }) {
  const closed = isClosedStage(card.stage);
  const followUp = followUpLabel(card);
  // A site named after its customer ("Fernwood Dental" at "Fernwood Dental") needs saying once.
  const showCustomer = card.customer.trim().toLowerCase() !== card.site.trim().toLowerCase();
  return (
    <Link
      href={`/agreements/${card.id}`}
      data-card
      data-amount-cents={card.annualCents ?? 0}
      style={{ "--i": index } as CSSProperties}
      className="settle group relative block overflow-hidden rounded-card border border-surface bg-surface p-4 text-ink shadow-card xl:max-[1600px]:p-3.5 transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-px hover:shadow-lift"
    >
      {followUp && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-attention-fg" />}
      <div className="flex items-center justify-between gap-2">
        <span className="text-label-sm font-medium whitespace-nowrap text-ink-2">{card.number ?? "Unnumbered"} · v{card.versionNo}</span>
        <span title={ageLabel(card.ageDays)} className="inline-flex items-center gap-1 text-label-sm text-ink-2">
          <Icon name="clock" className="size-3.5 xl:max-[1600px]:hidden" />
          <span aria-hidden="true">{ageShort(card.ageDays)}</span>
          <span className="sr-only">{ageLabel(card.ageDays)}</span>
        </span>
      </div>
      <h3 className={`mt-2.5 text-[15px] leading-snug tracking-tight ${closed ? "font-medium" : "font-semibold"}`}>{card.site}</h3>
      {showCustomer && <p className="text-label-sm text-ink-2">{card.customer}</p>}
      {(card.attention || followUp) && (
        <ul className="mt-2 flex flex-col gap-0.5 text-body-md font-semibold text-attention-fg">
          {card.attention && <li>{card.attention}</li>}
          {followUp && <li>{followUp}</li>}
        </ul>
      )}
      {(card.isRenewal || card.status === "expired") && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {card.isRenewal && <StatusPill tone="neutral" label="Renewal" />}
          {card.status === "expired" && <StatusPill tone="neutral" label="Expired" />}
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-hairline pt-3">
        {card.annualCents !== undefined ? (
          <span className="inline-flex items-baseline gap-2 leading-snug">
            <span className={`text-[15px] font-semibold tabular-nums ${closed ? "text-ink-2" : "text-ink"}`}>{formatCad(card.annualCents)}/yr</span>
            <span className="text-label-sm text-ink-2">{card.visitsPerYear} visits/yr</span>
          </span>
        ) : (
          <span className="text-label-sm text-ink-2">No service lines yet</span>
        )}
        <Icon name="chevron" className="size-4 text-ink-2 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-action" />
      </div>
    </Link>
  );
}
