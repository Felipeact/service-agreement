"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { ANNUAL_DISCOUNT_PERCENT, EXTRA_SEAT_CENTS, PLANS, formatPlanPrice, intervalCents, perMonthCents, type BillingInterval, type PlanKey } from "@/domain/billing";
import { PLAN_ACCESS, type AccessLevel } from "@/domain/billing/plan-access";

/** The plan the mockup marks "Suggested" and draws with the dark button. */
const SUGGESTED: PlanKey = "team";

const registerHref = (plan: PlanKey, interval: BillingInterval) => `/register?plan=${plan}${interval === "year" ? "&billing=annual" : ""}`;

/**
 * The pricing block from the approved redesign mockup (docs/redesign-mockup, pages "home" and "pricing"): the monthly/annual
 * toggle with its sliding knob and the three plan cards. Every figure comes from the billing catalog (PLANS), and each card's
 * button opens /register with its plan and the chosen interval.
 */
export function PlanPicker({ interval: initial = "month" }: { interval?: BillingInterval }) {
  const [interval, setInterval] = useState<BillingInterval>(initial);
  const toggle = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const pressed = toggle.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!pressed || !knob.current) return;
    knob.current.style.left = `${pressed.offsetLeft}px`;
    knob.current.style.width = `${pressed.offsetWidth}px`;
  }, [interval]);

  return (
    <>
      <div style={{ marginBottom: "32px" }}>
        <div className="toggle" id="billing" ref={toggle}>
          <span className="knob" ref={knob} />
          <button type="button" aria-pressed={interval === "month"} onClick={() => setInterval("month")}>
            Monthly
          </button>
          <button type="button" aria-pressed={interval === "year"} onClick={() => setInterval("year")}>
            Annual, save {ANNUAL_DISCOUNT_PERCENT}%
          </button>
        </div>
      </div>
      <div className="plans">
        {PLANS.map((plan, index) => (
          <div key={plan.key} className="plan rise" style={{ "--d": `${(index * 0.08).toFixed(2)}s` }}>
            <div>
              {plan.key === SUGGESTED && (
                <span className="pill violet" style={{ alignSelf: "flex-start" }}>
                  Suggested
                </span>
              )}
              <h3 style={{ margin: "0", fontSize: "24px", fontWeight: "500" }}>{plan.name}</h3>
              <div className="price">
                <span className="pp">{formatPlanPrice(perMonthCents(plan.monthlyCents, interval))}</span>
                <small>{interval === "year" ? ` CAD a month, billed ${formatPlanPrice(intervalCents(plan.monthlyCents, "year"))} yearly` : " CAD a month"}</small>
              </div>
              <ul>
                <li>{plan.liveAgreements} live agreements</li>
                <li>{plan.aiImports} AI imports a month</li>
                <li>
                  {plan.includedSeats} seats included, {formatPlanPrice(perMonthCents(EXTRA_SEAT_CENTS, interval))} per extra seat
                </li>
                <li>Every app feature</li>
              </ul>
              <Link className={plan.key === SUGGESTED ? "btn dark" : "btn white"} href={registerHref(plan.key, interval)}>
                Start with {plan.name}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

const ACCESS_LABEL: Record<AccessLevel, string> = { none: "—", read: "Read", write: "Read and write" };

/** The pricing page's comparison table from the mockup, drawn from the same catalog and the API/MCP access per plan. */
export function PlanTable() {
  const rows: { label: string; cell: (plan: (typeof PLANS)[number]) => string }[] = [
    { label: "Price", cell: (plan) => `${formatPlanPrice(plan.monthlyCents)} CAD/mo` },
    { label: "Live agreements", cell: (plan) => String(plan.liveAgreements) },
    { label: "AI imports a month", cell: (plan) => String(plan.aiImports) },
    { label: "Seats included", cell: (plan) => String(plan.includedSeats) },
    { label: "API and MCP", cell: (plan) => ACCESS_LABEL[PLAN_ACCESS[plan.key].api] },
  ];
  return (
    <div className="box scroll" style={{ marginTop: "48px" }}>
      <table className="tbl">
        <thead>
          <tr>
            <th>Compare</th>
            {PLANS.map((plan) => (
              <th key={plan.key} className="num">
                {plan.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <td>{row.label}</td>
              {PLANS.map((plan) => (
                <td key={plan.key} className="num">
                  {row.cell(plan)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
