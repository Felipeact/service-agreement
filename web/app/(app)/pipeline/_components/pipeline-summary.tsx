import Link from "next/link";
import { formatCad } from "@/lib/money";
import { EXPIRING_WINDOW_DAYS, type ExpiringAgreement } from "@/domain/pipeline";
import type { PipelineStats } from "@/lib/pipeline-stats";

const agreements = (count: number) => `${count} ${count === 1 ? "agreement" : "agreements"}`;

/**
 * The four tiles over the board from the approved mockup: money still in play, what was signed this month, what needs a
 * nudge, and what renews soon (which opens the full Expiring soon list). The figures come from `pipelineStats`.
 */
export function PipelineSummary({ stats, expiring = [] }: { stats: PipelineStats; expiring?: ExpiringAgreement[] }) {
  const expiringCents = expiring.reduce((sum, row) => sum + row.annualCents, 0);
  const unpriced = stats.openCents === 0 && stats.openCount > 0;
  return (
    <div className="tiles">
      <div className="tile rise" data-summary="open">
        <small>Open value</small>
        <b>{unpriced ? "Unpriced" : formatCad(stats.openCents)}</b>
        <span className="d">
          {agreements(stats.openCount)} in progress, sent and accepted{stats.unpricedCount > 0 && !unpriced ? `, ${stats.unpricedCount} unpriced` : ""}
        </span>
      </div>
      <div className="tile rise" data-summary="won">
        <small>Signed this month</small>
        <b>{formatCad(stats.signedCents)}</b>
        <span className="d">
          {agreements(stats.signedCount)}
          {stats.winRate === null ? "" : `, ${stats.winRate}% win rate`}
        </span>
      </div>
      <div className="tile rise" data-summary="active">
        <small>Need follow-up</small>
        <b>{stats.followUpCount}</b>
        <span className="d">Waiting past their stage&apos;s time</span>
      </div>
      <Link href="/pipeline?view=expiring" className="tile rise" data-summary="expiring">
        <small>Renewing in {EXPIRING_WINDOW_DAYS} days</small>
        <b>{expiring.length}</b>
        <span className="d">{expiring.length === 0 ? "Nothing ends soon" : `${formatCad(expiringCents)}/yr`}</span>
      </Link>
    </div>
  );
}
