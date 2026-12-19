/** The class strings of the agreement page, from the approved redesign mockup (SP-41): `.box` panels, `.btn` pills and `.in` fields. */
export const panel = "box";
export const secondaryButton = "btn white sm";
export const primaryButton = "btn dark sm";
export const linkButton = "inline-flex min-h-11 items-center text-[14px] font-semibold text-[var(--ink)] underline-offset-4 hover:underline lg:min-h-8";
export const field = "in";

/** "Mar, Jun, Sep, Dec" or "Every month". */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthsText = (months: readonly number[]) => (months.length === 12 ? "Every month" : months.map((month) => MONTHS[month - 1]).join(", "));

/** "$3,690" for whole dollars, "$3,690.50" otherwise. */
export function money(cents: number): string {
  const exact = cents % 100 !== 0;
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", currencyDisplay: "narrowSymbol", minimumFractionDigits: exact ? 2 : 0, maximumFractionDigits: exact ? 2 : 0 }).format(cents / 100);
}

export const units = (count: number) => `${count} ${count === 1 ? "unit" : "units"}`;
