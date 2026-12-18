"use client";

import { useState } from "react";
import Link from "next/link";
import { EXTRA_SEAT_CENTS, MAX_SEATS, PLANS, PLAN_KEYS, formatPlanPrice, intervalCents, monthlyTotalCents, perMonthCents, seatsAfterPlanChange, type BillingInterval, type PlanKey } from "@/domain/billing";
import type { PricingState } from "./state";

/** The refusal texts. The first two belong to the choices; the others are about starting at all. */
export const REFUSALS = {
  no_trade: "Choose at least one trade.",
  invalid_choice: "Choose a plan and your trades again.",
  not_configured: "Sign-up isn't open yet. Please check back soon.",
  unavailable: "We couldn't start sign-up. Try again in a minute.",
} as const;

/** The messages under the contact fields (register-seats S1). The seat message names the chosen plan's lowest count. */
export const FIELD_REFUSALS = {
  email: "Enter a work email we can reach you on.",
  company: "Enter your company name.",
  phone: "Enter a phone number with area code.",
  seats: (included: number) => `Choose between ${included} and ${MAX_SEATS} team members.`,
} as const;

/** The refusal for an email that already belongs to an org (checkout-email-in-use). It names no role, org or count. */
export const EMAIL_IN_USE = "This email already has a workspace.";

const planOf = (key: PlanKey) => PLANS.find((plan) => plan.key === key)!;

const MESSAGE = { margin: 0, padding: "12px 14px", borderRadius: "14px", background: "var(--badbg)", color: "var(--bad)", fontSize: "14px", fontWeight: 500 } as const;
const FIELD_MESSAGE = { margin: "-8px 0 0", color: "var(--bad)", fontSize: "14px", fontWeight: 500 } as const;

type RegisterFieldsProps = {
  state: PricingState;
  pending: boolean;
  /** The plan carried over from the pricing page (`/register?plan=team`); the radio starts on it. */
  initialPlan?: PlanKey;
  /** The billing interval carried over from the pricing page (`/register?billing=annual`). */
  initialInterval?: BillingInterval;
  action?: (formData: FormData) => void;
};

/**
 * The register form from the owner's mockup (docs/service_pacts_register): who is signing up, the trades, the plan and its
 * seats, and the button that starts the trial. The markup and copy are the mockup's; the fields carry the names the
 * `startTrialAction` reads, and a refusal is shown at the top with the visitor's own values kept.
 */
export function RegisterFields({ state, pending, initialPlan = "team", initialInterval = "month", action }: RegisterFieldsProps) {
  const refused = state.status === "idle" ? null : state;
  const values = refused?.values;
  const fields = refused?.fields ?? {};
  const ticked: string[] = refused?.trades ?? [];

  const [plan, setPlan] = useState<PlanKey>(() => PLAN_KEYS.find((key) => key === values?.plan) ?? initialPlan);
  const [seats, setSeats] = useState<string>(() => values?.seats || String(planOf(PLAN_KEYS.find((key) => key === values?.plan) ?? initialPlan).includedSeats));
  const [interval] = useState<BillingInterval>(initialInterval);
  const isAnnual = interval === "year";
  const chosen = planOf(plan);
  /** The plan row's price line: the monthly equivalent, and how it is billed. */
  const priceOf = (key: PlanKey) => formatPlanPrice(perMonthCents(planOf(key).monthlyCents, interval));
  const billedOf = (key: PlanKey) => (isAnnual ? `billed ${formatPlanPrice(intervalCents(planOf(key).monthlyCents, "year"))} yearly` : "billed monthly");
  const seatCount = /^[0-9]{1,3}$/.test(seats.trim()) ? Number(seats.trim()) : NaN;

  const extra = Number.isInteger(seatCount) && seatCount > chosen.includedSeats && seatCount <= MAX_SEATS ? seatCount - chosen.includedSeats : 0;

  const pickPlan = (next: PlanKey) => {
    setSeats(String(Number.isInteger(seatCount) ? seatsAfterPlanChange(plan, next, seatCount) : planOf(next).includedSeats));
    setPlan(next);
  };

  const messages: string[] = [];
  if (refused && (refused.status === "no_trade" || refused.status === "invalid_choice")) messages.push(REFUSALS[refused.status]);
  if (refused && (refused.status === "not_configured" || refused.status === "unavailable")) messages.push(REFUSALS[refused.status]);
  const companyMessage = refused?.status === "company_in_use" ? "A workspace with this company name already exists. Sign in, or ask its owner to invite you." : FIELD_REFUSALS.company;

  const TRADES = [
    { value: "hvac", label: "Heating and cooling", ticked: true },
    { value: "plumbing", label: "Plumbing", ticked: false },
    { value: "electrical", label: "Electrical", ticked: false },
    { value: "other", label: "Another trade", ticked: false },
  ] as const;

  return (
    <form
      // A new key remounts the form on every result, so a refusal shows the visitor's own values (React resets a form after an action).
      key={`${state.status}:${JSON.stringify(values ?? {})}`}
      action={action}
      noValidate
      style={{ display: "grid", gap: "16px" }}
    >
      {messages.map((message) => (
        <p key={message} role="alert" style={MESSAGE}>
          {message}
        </p>
      ))}
      <input type="hidden" name="plan" value={plan} />
      <input type="hidden" name="interval" value={interval} />
      <div className="seg" role="group" aria-label="Plan">
        {PLAN_KEYS.map((key) => (
          <button key={key} type="button" aria-pressed={plan === key} onClick={() => pickPlan(key)}>
            {planOf(key).name}
          </button>
        ))}
      </div>
      <p className="muted" style={{ margin: 0, fontSize: "14px" }}>
        {chosen.name}: {priceOf(plan)} CAD a month, {billedOf(plan)}. {chosen.liveAgreements} live agreements, {chosen.aiImports} AI imports a month, {chosen.includedSeats} seats included.
      </p>
      <label className="f" htmlFor="company-name">
        Company name
        <input className="in max-lg:min-h-11" id="company-name" name="company" type="text" autoComplete="organization" defaultValue={values?.company ?? ""} aria-invalid={fields.company ? true : undefined} aria-describedby={fields.company ? "register-company-message" : undefined} />
      </label>
      {fields.company && <p id="register-company-message" role="alert" style={FIELD_MESSAGE}>{companyMessage}</p>}
      <label className="f" htmlFor="work-email">
        Work email
        <input className="in max-lg:min-h-11" id="work-email" name="email" type="email" autoComplete="email" defaultValue={values?.email ?? ""} aria-invalid={fields.email ? true : undefined} aria-describedby={fields.email ? "register-email-message" : undefined} />
      </label>
      {fields.email &&
        (refused?.status === "email_in_use" ? (
          <p id="register-email-message" role="alert" style={FIELD_MESSAGE}>
            {EMAIL_IN_USE} <Link href="/login">Sign in</Link>
          </p>
        ) : (
          <p id="register-email-message" role="alert" style={FIELD_MESSAGE}>{FIELD_REFUSALS.email}</p>
        ))}
      <label className="f" htmlFor="phone">
        Phone
        <input className="in max-lg:min-h-11" id="phone" name="phone" type="tel" autoComplete="tel" defaultValue={values?.phone ?? ""} aria-invalid={fields.phone ? true : undefined} aria-describedby={fields.phone ? "register-phone-message" : undefined} />
      </label>
      {fields.phone && <p id="register-phone-message" role="alert" style={FIELD_MESSAGE}>{FIELD_REFUSALS.phone}</p>}
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: "2px" }}>
        <legend className="f" style={{ fontSize: "14px", fontWeight: 600, marginBottom: "6px" }}>
          Your trades
        </legend>
        {TRADES.map((trade) => (
          <label key={trade.value} className="check">
            <input type="checkbox" name="trade" value={trade.value} defaultChecked={refused ? ticked.includes(trade.value) : trade.ticked} />
            {trade.label}
          </label>
        ))}
      </fieldset>
      <label className="f" htmlFor="team-members">
        Team members
        <input className="in max-lg:min-h-11" id="team-members" name="seats" type="number" min={chosen.includedSeats} max={MAX_SEATS} value={seats} onChange={(event) => setSeats(event.target.value)} aria-invalid={fields.seats ? true : undefined} aria-describedby={fields.seats ? "register-seats-message" : undefined} />
      </label>
      {fields.seats && <p id="register-seats-message" role="alert" style={FIELD_MESSAGE}>{FIELD_REFUSALS.seats(chosen.includedSeats)}</p>}
      {extra > 0 && (
        <p className="muted" style={{ margin: 0, fontSize: "14px" }}>
          {formatPlanPrice(perMonthCents(chosen.monthlyCents, interval))} + {extra} extra {extra === 1 ? "seat" : "seats"} x {formatPlanPrice(perMonthCents(EXTRA_SEAT_CENTS, interval))} = {formatPlanPrice(perMonthCents(monthlyTotalCents(chosen, seatCount), interval))}
        </p>
      )}
      <button className="btn dark" type="submit" disabled={pending}>
        {pending ? "Starting…" : "Continue to payment"}
      </button>
      <p className="muted" style={{ margin: 0, fontSize: "13px" }}>
        Secure checkout with Stripe. {isAnnual ? "Card charged yearly" : "Card charged monthly"}, cancel anytime. By continuing you accept our <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link>.
      </p>
    </form>
  );
}
