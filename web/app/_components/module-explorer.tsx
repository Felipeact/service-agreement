"use client";

import { motion } from "motion/react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MODULES } from "./home-copy";
import { ModuleVisual } from "./module-visuals";

/**
 * The home page's "whole operation" panel: the parts of the product as a list of tabs on the left and the chosen part's
 * text and sample screen on the right. Below 1024px the list becomes a row that scrolls sideways.
 */
export function ModuleExplorer() {
  return (
    <Tabs defaultValue={MODULES[0].key} orientation="vertical" className="flex-col gap-0 overflow-hidden rounded-panel border border-hairline bg-surface lg:flex-row">
      <TabsList
        variant="line"
        aria-label="Parts of Service Pacts"
        className="flex h-auto w-full flex-row items-stretch justify-start gap-0 overflow-x-auto border-b border-hairline bg-board p-0 group-data-vertical/tabs:flex-row lg:w-72 lg:shrink-0 lg:border-r lg:border-b-0 lg:group-data-vertical/tabs:flex-col"
      >
        {MODULES.map((module, i) => (
          <TabsTrigger
            key={module.key}
            value={module.key}
            className="h-auto min-h-14 flex-none justify-start gap-3 rounded-none border-0 border-hairline px-5 py-3 text-left text-body-md font-semibold whitespace-nowrap text-ink-2 group-data-vertical/tabs:w-auto after:hidden hover:text-ink data-active:bg-night data-active:text-surface lg:min-h-16 lg:border-b lg:group-data-vertical/tabs:w-full"
          >
            <span aria-hidden="true" className="text-label-sm font-medium tabular-nums opacity-60">
              {i + 1}
            </span>
            {module.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {MODULES.map((module) => (
        <TabsContent key={module.key} value={module.key} className="min-w-0 bg-ground p-5 sm:p-8 lg:p-10">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }} className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="flex flex-col gap-4">
              <h3 className="text-[24px] leading-tight font-extrabold tracking-[-0.03em] text-ink sm:text-headline-lg">{module.title}</h3>
              <p className="max-w-[52ch] text-[15px] leading-relaxed text-ink-nav">{module.text}</p>
              <ul className="flex flex-col gap-2 border-t border-hairline pt-4">
                {module.points.map((point) => (
                  <li key={point} className="flex items-center gap-2.5 text-body-md font-medium text-ink">
                    <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-action" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
            <div className="min-w-0">
              <ModuleVisual moduleKey={module.key} />
            </div>
          </motion.div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
