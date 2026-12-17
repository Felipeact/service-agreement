"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Keyboard, MessageCircle, RotateCcw } from "lucide-react";
import { ASSISTANT_NAME } from "@/domain/technical-reports/assistant";
import { NEW_REPORT_ROUTES, OFFLINE_CATCH_UP_HREF, usePhoneLeftovers } from "@/lib/pwa/field-routes";

/**
 * Work that lives only on this phone, at the top of the Reports list: a conversation that has no client yet (so it could not be
 * saved as a draft), a typed report not yet saved, and answers recorded with no signal. The New report sheet shows only the three
 * ways to start (SP-10 mockup), so this is where they are found again. Nothing shows when the phone holds nothing.
 */
export function PhoneLeftovers() {
  const left = usePhoneLeftovers();
  type Row = { href: string; icon: ReactNode; title: string; text: string };
  const candidates: (Row | false)[] = [
    left.offlineAnswers && { href: OFFLINE_CATCH_UP_HREF, icon: <RotateCcw className="size-5" />, title: "Report recorded with no signal", text: `${ASSISTANT_NAME} can fill it in now` },
    left.talked && { href: NEW_REPORT_ROUTES.camera, icon: <MessageCircle className="size-5" />, title: "Conversation in progress", text: "Resume where you left off" },
    left.typed && { href: NEW_REPORT_ROUTES.typing, icon: <Keyboard className="size-5" />, title: "Typed report not saved yet", text: "Continue typing" },
  ];
  const rows = candidates.filter((row): row is Row => row !== false);
  if (rows.length === 0) return null;
  return (
    <section aria-label="On this phone" className="flex flex-col gap-2">
      <h2 className="px-1 text-label-sm font-bold tracking-wide text-ink-2 uppercase">On this phone</h2>
      <ul className="flex flex-col gap-2 md:grid md:grid-cols-2">
        {rows.map((row) => (
          <li key={row.href}>
            <Link href={row.href} transitionTypes={["nav-forward"]} className="flex min-h-[72px] items-center gap-3 rounded-panel border border-action-glow bg-action-tint p-3.5 transition-transform duration-100 active:scale-[0.98] motion-reduce:transition-none">
              <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-control bg-surface text-action">{row.icon}</span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[15px] font-bold text-ink">{row.title}</span>
                <span className="truncate text-body-md text-ink-2">{row.text}</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-2" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
