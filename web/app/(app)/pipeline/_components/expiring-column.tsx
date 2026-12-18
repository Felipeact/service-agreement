import Link from "next/link";
import { formatTermDate } from "@/domain/agreement/term";
import { expiringLabel, EXPIRING_WINDOW_DAYS, type ExpiringAgreement } from "@/domain/pipeline";
import { formatCad } from "@/lib/money";
import { ColumnHeader } from "./kanban-column";

/**
 * Accepted agreements ending within 90 days, as a sixth column beside Refused in the mockup's column style (renewal S6).
 * Its title links to the full list.
 */
export function ExpiringColumn({ rows, today }: { rows: ExpiringAgreement[]; today: string }) {
  const total = rows.reduce((sum, row) => sum + row.annualCents, 0);
  return (
    <section data-column="expiring" id="panel-expiring" aria-labelledby="column-expiring" className="col">
      <ColumnHeader id="column-expiring" title={<Link href="/pipeline?view=expiring">Expiring soon</Link>} tone="gray" count={rows.length} total={formatCad(total)} />
      {rows.length === 0 ? (
        <p className="muted" style={{ margin: 0, padding: "8px", fontSize: "13px" }}>
          Nothing ends in the next {EXPIRING_WINDOW_DAYS} days
        </p>
      ) : (
        rows.map((row, index) => (
          <Link key={row.id} href={`/agreements/${row.id}`} data-expiring className="deal rise" style={{ "--d": `${(index * 0.05).toFixed(2)}s` }}>
            <b>{row.site}</b>
            <small>{row.customer}</small>
            <span className="amt">{formatCad(row.annualCents)}/yr</span>
            <span className="warnline">Ends {formatTermDate(row.termEnd)}</span>
            <small>{expiringLabel(row, today)}</small>
          </Link>
        ))
      )}
    </section>
  );
}
