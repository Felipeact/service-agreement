import Link from "next/link";
import type { ReactNode } from "react";

export type DataColumn<Row> = {
  /** The column heading, in the mockup's mono caps. */
  label: string;
  cell: (row: Row) => ReactNode;
  /** A number column: right aligned, tabular figures. */
  num?: boolean;
  /** Hidden on a phone, where the table stacks into cards. */
  hideSmall?: boolean;
};

/**
 * The approved redesign mockup's table (docs/redesign-mockup, `table`): mono caps headings, hairline rows, and on a phone each
 * row stacks into a two-column card. A row is one link: the first cell carries it and stretches it over the row.
 */
export function DataTable<Row>({ columns, rows, rowKey, href, linkLabel, label }: { columns: DataColumn<Row>[]; rows: Row[]; rowKey: (row: Row) => string; href?: (row: Row) => string | null; /** The row link's accessible name, when the first cell's text alone would not say where it goes. */ linkLabel?: (row: Row) => string; label?: string }) {
  return (
    <div className="scroll">
      <table className="tbl stack" aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.label} className={column.num ? "num" : undefined} scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const to = href?.(row) ?? null;
            return (
              <tr key={rowKey(row)} className={to ? "linked" : undefined}>
                {columns.map((column, index) => (
                  <td key={column.label} className={[column.num ? "num" : "", column.hideSmall ? "hide-s" : ""].join(" ").trim() || undefined}>
                    {index === 0 && to ? (
                      <Link href={to} className="row-link" aria-label={linkLabel?.(row)}>
                        {column.cell(row)}
                      </Link>
                    ) : (
                      column.cell(row)
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
