"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { TRADE_PAGES } from "@/components/site/content";

/**
 * The home page's trades: each trade's name set large, the open one in full ink and the rest muted, like a list of drawings.
 * One opens at a time, by tap or keyboard, and shows its starter pack.
 */
export function TradeList() {
  const [openCode, setOpenCode] = useState<string>(TRADE_PAGES[0].code);

  const handleToggle = (code: string) => setOpenCode((current) => (current === code ? "" : code));

  return (
    <ul className="flex flex-col border-t border-ink">
      {TRADE_PAGES.map((trade) => {
        const isOpen = trade.code === openCode;
        const panelId = `trade-${trade.code}`;
        return (
          <li key={trade.code} className="border-b border-line-strong">
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => handleToggle(trade.code)}
                className="flex min-h-16 w-full items-center justify-between gap-4 py-4 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-action"
              >
                <span className={`text-headline-lg leading-none font-extrabold tracking-[-0.04em] transition-colors sm:text-[44px] lg:text-[56px] ${isOpen ? "text-ink" : "text-line-strong hover:text-ink-2"}`}>{trade.name}</span>
                <span className={`shrink-0 rounded-full px-3 py-1 text-label-sm font-semibold ${trade.code === "other" ? "bg-board text-ink-2" : "bg-pill-completed text-pill-completed-ink"}`}>{trade.status}</span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={panelId}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <div className="grid gap-5 pb-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-10">
                    <p className="max-w-[56ch] text-[15px] leading-relaxed text-ink-nav">
                      {trade.blurb}
                      {trade.count ? ` ${trade.count} to start from.` : ""}
                    </p>
                    <div className="flex flex-col gap-4">
                      <ul className="flex flex-wrap gap-2">
                        {trade.items.map((item) => (
                          <li key={item} className="rounded-full border border-hairline bg-surface px-3 py-1.5 text-body-md font-medium text-ink">
                            {item}
                          </li>
                        ))}
                      </ul>
                      <Link href={`/trades#${trade.code}`} className="inline-flex min-h-11 w-fit items-center text-body-md font-semibold text-action underline-offset-4 hover:underline">
                        {trade.code === "other" ? "How a pack is drafted for your trade" : `See the ${trade.name.toLowerCase()} pack`}
                      </Link>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}
