"use client";

import { useActionState, useState } from "react";
import {
  MONTH_PRESETS,
  prefillMonths,
  type EquipmentChoice,
  type MonthPreset,
  type ServiceLineInput,
} from "@/domain/agreement";
import { DEFAULT_ITEM_WORDS, type ItemWords } from "@/domain/org-settings";
import { Button } from "@/components/ui/button";
import { MonthGrid, monthBox as box, monthChoice as choice } from "@/components/ui/month-grid";
import { TextInput } from "@/components/ui/text-input";
import { DEFAULT_RATES, recipeFor, suggestedCostPerVisit } from "@/domain/agreement/service-plan";
import { messageFor, type LineState } from "./state";

type LineFormProps = {
  /** Prefixes the field ids, so several forms can share a page. */
  idPrefix: string;
  initial: ServiceLineInput;
  state: LineState;
  pending: boolean;
  submitLabel: string;
  /** The equipment types the line can cover, in display order (cadence AC 8). */
  choices?: EquipmentChoice[];
  /** The checked visit months, 1 = January (lesson L-014: the control holds them). */
  checked?: number[];
  /** The checked equipment type ids. */
  types?: string[];
  onToggleMonth?: (month: number) => void;
  onToggleType?: (typeId: string) => void;
  onPreset?: (preset: MonthPreset) => void;
  /** The add or save action; absent in tests that only render markup. */
  action?: (formData: FormData) => void;
  onCancel?: () => void;
  /** The org's item words; the default when absent (item-vocabulary AC 5). */
  words?: ItemWords;
};

const legend = "text-body-md font-medium text-ink";

/**
 * The suggested price a visit for the checked equipment: the labour of all its units at the shop rate, as the standard plan
 * prices it. `null` when no checked type knows its unit count.
 */
export function suggestedVisitPrice(choices: readonly EquipmentChoice[], checked: readonly string[]): { cents: number; minutes: number } | null {
  const picked = choices.filter((choice) => checked.includes(choice.id) && (choice.units ?? 0) > 0);
  if (picked.length === 0) return null;
  const minutes = picked.reduce((sum, choice) => sum + (choice.units ?? 0) * recipeFor(choice).minutesPerUnit, 0);
  return { cents: suggestedCostPerVisit(minutes, DEFAULT_RATES), minutes };
}

const dollars = (cents: number) => `$${(cents / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Description, visit months, equipment covered and cost per visit; each field's message sits under it. */
export function LineForm({
  idPrefix,
  initial,
  state,
  pending,
  submitLabel,
  choices = [],
  checked = [],
  types = [],
  onToggleMonth,
  onToggleType,
  onPreset,
  action,
  onCancel,
  words = DEFAULT_ITEM_WORDS,
}: LineFormProps) {
  const values = state.status === "invalid" ? state.values : initial;
  const errors = state.status === "invalid" ? state.errors : {};
  const message = messageFor(state.status);
  const monthsError = `${idPrefix}-visitMonths-error`;
  const typesError = `${idPrefix}-assetTypeIds-error`;
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-[minmax(0,3fr)_minmax(0,1fr)] md:items-start">
        <TextInput
          id={`${idPrefix}-description`}
          name="description"
          label="Description"
          defaultValue={values.description}
          error={errors.description}
          maxLength={200}
        />
        <TextInput
          id={`${idPrefix}-costPerVisit`}
          name="costPerVisit"
          label="Cost per visit"
          inputMode="decimal"
          placeholder="$0.00"
          defaultValue={values.costPerVisit}
          error={errors.costPerVisit}
        />
      </div>
      <SuggestedPrice idPrefix={idPrefix} suggestion={suggestedVisitPrice(choices, types)} />

      <fieldset className="flex flex-col gap-1.5" aria-describedby={errors.assetTypeIds ? typesError : undefined}>
        <legend className={`${legend} mb-1.5`}>{`${words.Plural} covered`}</legend>
        <div className="flex flex-wrap gap-1.5">
          {choices.map((type) => (
            <label key={type.id} className={`${choice} px-3`}>
              <input
                type="checkbox"
                name="assetTypeIds"
                value={type.id}
                checked={types.includes(type.id)}
                onChange={() => onToggleType?.(type.id)}
                className={box}
              />
              {type.name}
            </label>
          ))}
        </div>
        {errors.assetTypeIds && (
          <p id={typesError} className="text-label-sm font-medium text-danger">
            {`Choose at least one ${words.singular} type`}
          </p>
        )}
      </fieldset>

      <MonthGrid
        name="visitMonths"
        legend="Visit months"
        checked={checked}
        onToggle={onToggleMonth}
        onPreset={onPreset}
        error={errors.visitMonths}
        errorId={monthsError}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {submitLabel}
        </Button>
        {onCancel && <Button onClick={onCancel}>Cancel</Button>}
      </div>
      {message && (
        <p role="alert" className="text-body-md font-medium text-danger">
          {message}
        </p>
      )}
    </form>
  );
}

type ControlProps = Omit<LineFormProps, "state" | "pending" | "action" | "checked" | "types" | "onToggleMonth" | "onToggleType" | "onPreset"> & {
  action: (formData: FormData) => Promise<LineState>;
  /** Called after a successful save, e.g. to close an inline editor. */
  onSaved?: () => void;
};

/** "Suggested $3,690.00 a visit: 27.3 h on site at $135.00 an hour. Use it", which fills the cost field. */
function SuggestedPrice({ idPrefix, suggestion }: { idPrefix: string; suggestion: { cents: number; minutes: number } | null }) {
  if (!suggestion) return null;
  const { cents, minutes } = suggestion;
  function handleUse() {
    const input = document.getElementById(`${idPrefix}-costPerVisit`);
    if (input instanceof HTMLInputElement) input.value = (cents / 100).toFixed(2);
  }
  return (
    <p data-suggested-price className="-mt-1 flex flex-wrap items-center gap-x-2 text-label-sm text-ink-2">
      {`Suggested ${dollars(cents)} a visit: ${Math.round(minutes / 6) / 10} h on site at ${dollars(DEFAULT_RATES.hourlyRateCents)} an hour.`}
      <button type="button" onClick={handleUse} className="inline-flex min-h-11 items-center font-semibold text-action hover:underline lg:min-h-0">
        Use it
      </button>
    </p>
  );
}

type Picked = { months: number[]; types: string[]; edited: boolean };

const toggled = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/**
 * Holds the checked months and types. A new line's grid follows the checked types' default months until it is
 * changed by hand; a saved line's grid starts as edited, so its months never change by surprise (cadence AC 10).
 */
export function LineFormControl({ action, onSaved, initial, choices = [], ...props }: ControlProps) {
  const start = (): Picked => ({ months: initial.visitMonths.map(Number), types: initial.assetTypeIds, edited: initial.visitMonths.length > 0 });
  const [picked, setPicked] = useState<Picked>(start);
  const [state, formAction, pending] = useActionState<LineState, FormData>(
    async (_previous, formData) => {
      const next = await action(formData);
      if (next.status === "saved") {
        setPicked(start());
        onSaved?.();
      }
      return next;
    },
    { status: "idle" },
  );
  return (
    <LineForm
      {...props}
      initial={initial}
      choices={choices}
      state={state}
      pending={pending}
      action={formAction}
      checked={picked.months}
      types={picked.types}
      onToggleMonth={(month) => setPicked((p) => ({ ...p, months: toggled(p.months, month).sort((a, b) => a - b), edited: true }))}
      onPreset={(preset) => setPicked((p) => ({ ...p, months: [...MONTH_PRESETS[preset]], edited: true }))}
      onToggleType={(typeId) =>
        setPicked((p) => {
          const types = toggled(p.types, typeId);
          return { ...p, types, months: prefillMonths({ choices, checked: types, current: p.months, edited: p.edited }) };
        })
      }
    />
  );
}
