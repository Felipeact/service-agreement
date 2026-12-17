"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Camera, Hand, Keyboard, Mic, RotateCcw } from "lucide-react";
import { ASSISTANT_NAME } from "@/domain/technical-reports/assistant";
import { readDraft } from "@/lib/offline-draft";
import { isWorthResuming, loadSession } from "@/lib/assistant-session-store";
import { listAnswers } from "@/lib/offline-interview-store";

/** Where each way of writing a report starts. The assistant reads `mode`; the editor opens with `by=typing`. */
export const NEW_REPORT_ROUTES = {
  handsFree: "/technical-reports/assistant?mode=hands-free",
  camera: "/technical-reports/assistant",
  typing: "/technical-reports/new?by=typing",
} as const;

/** Where answers recorded with no signal are turned into a draft (SP-8). */
const OFFLINE_CATCH_UP_HREF = "/technical-reports/assistant?catch-up=1";

type Choice = { href: string; icon: ReactNode; title: string; text: string; points: string[]; isMain?: boolean };

const CHOICES: Choice[] = [
  {
    href: NEW_REPORT_ROUTES.handsFree,
    icon: <Hand className="size-6" />,
    title: "Hands free",
    text: `Talk the job through with ${ASSISTANT_NAME}. Big buttons, the phone can stay in your pocket.`,
    points: ["One question at a time", `Say "Stand by" to pause`, "You check the draft before saving"],
    isMain: true,
  },
  {
    href: NEW_REPORT_ROUTES.camera,
    icon: <Camera className="size-6" />,
    title: "Talk and show",
    text: "Talk it through with the camera ready to read nameplates and keep photos.",
    points: ["Reads the model and serial from one picture", "Photos are added after you save"],
  },
  {
    href: NEW_REPORT_ROUTES.typing,
    icon: <Keyboard className="size-6" />,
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
  const [unsaved, setUnsaved] = useState<{ typed: boolean; talked: boolean }>({ typed: false, talked: false });
  const [hasOfflineAnswers, setHasOfflineAnswers] = useState(false);

  // Browser storage can only be read after hydration, so what was left on the phone arrives in an effect.
  useEffect(() => {
    const now = Date.now();
    const session = loadSession(window.localStorage, now);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUnsaved({ typed: readDraft(window.localStorage, null, now) !== null, talked: Boolean(session && isWorthResuming(session)) });
    void listAnswers(now).then((answers) => setHasOfflineAnswers(answers.length > 0));
  }, []);

  return (
    <div className="flex flex-col gap-4">
      {hasOfflineAnswers && (
        <div role="region" aria-label="Answers recorded offline" className="flex flex-col gap-3 rounded-card border border-action-glow bg-action-tint p-4 sm:flex-row sm:items-center">
          <RotateCcw aria-hidden="true" className="size-5 shrink-0 text-action" />
          <p className="flex-1 text-body-md">
            <span className="font-semibold">You recorded a report with no signal.</span> {ASSISTANT_NAME} can fill it in now.
          </p>
          <ChoiceLink href={OFFLINE_CATCH_UP_HREF}>Fill in the report</ChoiceLink>
        </div>
      )}

      {(unsaved.typed || unsaved.talked) && (
        <div role="region" aria-label="Unsaved work on this phone" className="flex flex-col gap-3 rounded-card border border-action-glow bg-action-tint p-4 sm:flex-row sm:items-center">
          <RotateCcw aria-hidden="true" className="size-5 shrink-0 text-action" />
          <p className="flex-1 text-body-md">
            <span className="font-semibold">You have a report you didn&apos;t save.</span> It was kept on this phone.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            {unsaved.talked && <ChoiceLink href={NEW_REPORT_ROUTES.camera}>Resume the conversation</ChoiceLink>}
            {unsaved.typed && <ChoiceLink href={NEW_REPORT_ROUTES.typing}>Continue typing</ChoiceLink>}
          </div>
        </div>
      )}

      <ul className="grid gap-3 md:grid-cols-3" aria-label="Ways to write the report">
        {CHOICES.map((choice) => (
          <li key={choice.title} className="flex">
            <Link
              href={choice.href}
              className={`group flex w-full flex-col gap-3 rounded-panel border p-5 outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action ${
                choice.isMain ? "border-action bg-surface shadow-card hover:bg-action-tint" : "border-hairline bg-surface hover:border-line-strong hover:bg-ground"
              }`}
            >
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className={`grid size-12 shrink-0 place-items-center rounded-full ${choice.isMain ? "bg-action text-surface" : "bg-action-tint text-action"}`}>
                  {choice.icon}
                </span>
                <span className="flex flex-col">
                  <span className="text-[17px] font-bold tracking-tight text-ink">{choice.title}</span>
                  {choice.href !== NEW_REPORT_ROUTES.typing && (
                    <span className="inline-flex items-center gap-1 text-label-sm text-ink-2"><Mic aria-hidden="true" className="size-3" />Voice, with {ASSISTANT_NAME}</span>
                  )}
                </span>
              </span>
              <span className="text-body-md leading-5 text-ink-nav">{choice.text}</span>
              <ul className="flex flex-col gap-1 text-body-md text-ink-2">
                {choice.points.map((point) => (
                  <li key={point} className="flex gap-2"><span aria-hidden="true" className="mt-[7px] size-1 shrink-0 rounded-full bg-ink-2" />{point}</li>
                ))}
              </ul>
              <span className={`mt-auto inline-flex min-h-11 items-center justify-center rounded-control px-4 text-body-md font-semibold ${choice.isMain ? "bg-action text-surface group-hover:bg-action-hover" : "border border-field text-ink"}`}>
                {choice.href === NEW_REPORT_ROUTES.typing ? "Open the form" : "Start talking"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-body-md text-ink-2">Whichever you pick, nothing is sent until you check the report and send it yourself. The voice options use your 20 minutes of assistant time a day.</p>
    </div>
  );
}

function ChoiceLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center justify-center rounded-control border border-field bg-surface px-4 text-body-md font-semibold text-ink hover:bg-ground">
      {children}
    </Link>
  );
}
