"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Camera, Keyboard, Mic } from "lucide-react";
import { ASSISTANT_NAME } from "@/domain/technical-reports/assistant";
import { NEW_REPORT_ROUTES, OFFLINE_CATCH_UP_HREF, usePhoneLeftovers } from "@/lib/pwa/field-routes";

export { NEW_REPORT_ROUTES };

type Choice = { href: string; icon: ReactNode; title: string; text: string; points: string[]; isMain?: boolean };

const CHOICES: Choice[] = [
  {
    href: NEW_REPORT_ROUTES.handsFree,
    icon: <Mic className="size-[22px]" />,
    title: "Hands free",
    text: `Talk the job through with ${ASSISTANT_NAME}. Big buttons, the phone can stay in your pocket.`,
    points: ["One question at a time", `Say "Stand by" to pause`, "You check the draft before saving"],
    isMain: true,
  },
  {
    href: NEW_REPORT_ROUTES.camera,
    icon: <Camera className="size-[22px]" />,
    title: "Talk and show",
    text: "Talk it through with the camera ready to read nameplates and keep photos.",
    points: ["Reads the model and serial from one picture", "Photos are added after you save"],
  },
  {
    href: NEW_REPORT_ROUTES.typing,
    icon: <Keyboard className="size-[22px]" />,
    title: "Type it",
    text: "Fill in the report yourself, or start from the client's contract.",
    points: ["Checklist filled from the contract", "Works with no signal; it uploads later"],
  },
];

/**
 * The first step of a new report: how the technician wants to write it. Each choice is a plain link, so it works with a tap, a click
 * or the keyboard. Work left unsaved on this phone is offered first, so starting again never hides it.
 */
export function NewReportChoice() {
  const leftovers = usePhoneLeftovers();
  const unsaved = { typed: leftovers.typed, talked: leftovers.talked };
  const hasOfflineAnswers = leftovers.offlineAnswers;

  return (
    <div className="flex flex-col gap-6">
      <ul className="tiles tile-grid m-0 list-none p-0" aria-label="Ways to write the report">
        {CHOICES.map((choice) => (
          <li key={choice.title} className="contents">
            <Link href={choice.href} className="tile gap-2.5">
              <span aria-hidden="true" className="gicon">
                {choice.icon}
              </span>
              <b className="!text-[22px]">{choice.title}</b>
              <span className="d">{choice.text}</span>
            </Link>
          </li>
        ))}
      </ul>

      {(hasOfflineAnswers || unsaved.typed || unsaved.talked) && (
        <section aria-labelledby="on-this-phone" className="box">
          <header>
            <div>
              <h2 id="on-this-phone">On this phone</h2>
              <p>Not sent yet</p>
            </div>
          </header>
          <div className="list-rows">
            {hasOfflineAnswers && (
              <Link href={OFFLINE_CATCH_UP_HREF} aria-label="Answers recorded offline: fill in the report">
                <span>
                  <b>You recorded a report with no signal.</b>
                  <br />
                  <span className="muted">{ASSISTANT_NAME} can fill it in now.</span>
                </span>
                <span className="muted whitespace-nowrap">Fill in the report</span>
              </Link>
            )}
            {unsaved.talked && (
              <Link href={NEW_REPORT_ROUTES.camera}>
                <span>
                  <b>A conversation you didn&apos;t save</b>
                  <br />
                  <span className="muted">It was kept on this phone.</span>
                </span>
                <span className="muted whitespace-nowrap">Resume the conversation</span>
              </Link>
            )}
            {unsaved.typed && (
              <Link href={NEW_REPORT_ROUTES.typing}>
                <span>
                  <b>A typed report you didn&apos;t save</b>
                  <br />
                  <span className="muted">It was kept on this phone.</span>
                </span>
                <span className="muted whitespace-nowrap">Continue typing</span>
              </Link>
            )}
          </div>
        </section>
      )}
      <p className="m-0 text-[14px] text-[var(--ink2)]">Whichever you pick, nothing is finished until you check the report and finish it yourself. The voice options use your 20 minutes of assistant time a day.</p>
    </div>
  );
}
