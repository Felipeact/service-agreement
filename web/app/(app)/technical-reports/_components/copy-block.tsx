"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** A block of code or JSON with a Copy button. The text is shown as is; copying falls back to selecting it by hand. */
export function CopyBlock({ label, text }: { label: string; text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };

  return (
    <div className="overflow-hidden rounded-card border border-hairline">
      <div className="flex items-center justify-between gap-2 border-b border-hairline bg-ground pl-3">
        <span className="text-label-sm font-semibold text-ink-2">{label}</span>
        <button type="button" onClick={() => void handleCopy()} className="inline-flex min-h-11 items-center gap-1.5 px-3 text-label-sm font-semibold text-action hover:underline lg:min-h-9" aria-label={`Copy ${label}`}>
          {state === "copied" ? <Check aria-hidden="true" className="size-3.5" /> : <Copy aria-hidden="true" className="size-3.5" />}
          {state === "copied" ? "Copied" : state === "failed" ? "Select and copy" : "Copy"}
        </button>
      </div>
      <pre tabIndex={0} className="max-h-80 overflow-auto bg-night p-3 text-label-sm leading-5 text-night-ink"><code>{text}</code></pre>
    </div>
  );
}
