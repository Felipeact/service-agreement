"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { SectionPanel } from "@/components/ui/section-panel";
import { TextInput } from "@/components/ui/text-input";
import type { PrefilledDraft } from "@/domain/technical-reports";
import type { ContractSearchState, PrefillState } from "../_actions/contract-prefill";

export type ContractActions = {
  search: (query: string) => Promise<ContractSearchState>;
  loadPrefill: (agreementId: string, workDate: string) => Promise<PrefillState>;
};

type Props = {
  actions: ContractActions;
  /** The work date now in the form, which decides the seasonal checklist items. */
  getWorkDate: () => string;
  /** The contract the report started from, shown after a pick. */
  linkedTo: string | null;
  onPick: (draft: PrefilledDraft, label: string) => void;
};

/** An optional shortcut: search an accepted contract and fill the client, site, units and checklist. A report without one stands alone. */
export function ContractPicker({ actions, getWorkDate, linkedTo, onPick }: Props) {
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<Extract<ContractSearchState, { success: true }>["options"] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isWorking, startWorking] = useTransition();

  const handleSearch = () => {
    setMessage(null);
    startWorking(async () => {
      const found = await actions.search(query);
      if (!found.success) return setMessage(found.message);
      setOptions(found.options);
    });
  };

  const handlePick = (agreementId: string, label: string) => {
    setMessage(null);
    startWorking(async () => {
      const loaded = await actions.loadPrefill(agreementId, getWorkDate());
      if (!loaded.success) return setMessage(loaded.message);
      onPick(loaded.draft, label);
      setOptions(null);
    });
  };

  return (
    <SectionPanel id="contract-picker" title="Start from a contract" note="Optional. Fills in the client, site, units and checklist, with no prices.">
      <div className="flex flex-col gap-3">
        {linkedTo && <p className="text-body-md font-medium text-ink">Filled in from {linkedTo}. You can still change anything below.</p>}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <TextInput id="contract-query" label="Client, site or contract number" value={query} onChange={(event) => setQuery(event.target.value)} className="sm:flex-1" />
          <Button type="button" onClick={handleSearch} disabled={isWorking}>{isWorking ? "Searching…" : "Search"}</Button>
        </div>
        {message && <p role="alert" className="text-body-md font-medium text-danger">{message}</p>}
        {options && options.length === 0 && <p className="text-body-md text-ink-2">No accepted contract matches. You can still write the report without one.</p>}
        {options && options.length > 0 && (
          <ul className="flex flex-col divide-y divide-hairline rounded-card border border-hairline">
            {options.map((option) => {
              const label = [option.customerName, option.siteName, option.number].filter(Boolean).join(" · ");
              return (
                <li key={option.agreementId}>
                  <button type="button" onClick={() => handlePick(option.agreementId, label)} disabled={isWorking} className="flex min-h-11 w-full flex-col items-start gap-0.5 px-3 py-2 text-left hover:bg-ground focus-visible:outline-2 focus-visible:outline-action">
                    <span className="text-body-md font-semibold">{option.customerName}</span>
                    <span className="text-label-sm text-ink-2">{[option.siteName, option.siteAddress, option.number].filter(Boolean).join(" · ")}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </SectionPanel>
  );
}
