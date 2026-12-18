import Link from "next/link";
import { followUpLabel } from "@/domain/pipeline";
import { formatCad } from "@/lib/money";
import type { PipelineCard } from "@/application/ports";
import { ageLabel } from "@/lib/age";

/**
 * One agreement as the approved redesign mockup draws it (docs/redesign-mockup, `boardHTML`): the site, the customer, the
 * yearly amount, then either what needs the estimator (in the warning colour) or how long ago it last moved.
 */
export function KanbanCard({ card, index = 0 }: { card: PipelineCard; index?: number }) {
  const followUp = followUpLabel(card);
  const warning = card.attention ?? followUp;
  // A site named after its customer ("Fernwood Dental" at "Fernwood Dental") needs saying once.
  const showCustomer = card.customer.trim().toLowerCase() !== card.site.trim().toLowerCase();
  return (
    <Link href={`/agreements/${card.id}`} data-card data-amount-cents={card.annualCents ?? 0} className="deal rise" style={{ "--d": `${(index * 0.05).toFixed(2)}s` }}>
      <b>{card.site}</b>
      {showCustomer && <small>{card.customer}</small>}
      <span className="amt">{card.annualCents !== undefined ? `${formatCad(card.annualCents)}/yr` : "No service lines yet"}</span>
      {warning ? (
        <span className="warnline">
          {card.attention}
          {card.attention && followUp ? " · " : ""}
          {followUp}
        </span>
      ) : (
        <small>
          {card.number ?? "Unnumbered"} · v{card.versionNo} · {ageLabel(card.ageDays)}
        </small>
      )}
      {(card.isRenewal || card.status === "expired") && <small>{[card.isRenewal && "Renewal", card.status === "expired" && "Expired"].filter(Boolean).join(" · ")}</small>}
    </Link>
  );
}
