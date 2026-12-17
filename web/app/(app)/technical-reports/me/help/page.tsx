import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { ScreenTransition } from "@/components/shell/screen-transition";
import { ASSISTANT_NAME } from "@/domain/technical-reports/assistant";
import { ModuleOff } from "../../_components/list-view";
import { reportContext } from "../../_data-access/reports";

export const metadata: Metadata = { title: "Help" };

/** What the technician asks most, as short answers. Each one matches how the app works today (CONTEXT.md, Technical reports). */
const ANSWERS: { question: string; answer: string }[] = [
  { question: "How do I start a report?", answer: `Tap the blue + button. Hands free and Talk and show are a conversation with ${ASSISTANT_NAME}; Type it is the five-step form.` },
  { question: "Where does my conversation go?", answer: `Once ${ASSISTANT_NAME} has the client's name, the conversation is saved as a draft and shows under Drafts in Reports. Nothing is sent until you check it and send it yourself.` },
  { question: "What if there is no signal?", answer: "The form works with no signal and keeps what you type on this phone. Hands free can record your answers and fill in the report when the signal is back. Anything kept on the phone shows at the top of Reports." },
  { question: "How does the client sign off?", answer: "When you send a report you choose: the client gets an email link to confirm it, or it goes without a confirmation." },
  { question: "I sent a report with a mistake", answer: "Open it and choose Create a correction. It starts a new version to fix and send; the sent one is kept." },
  { question: "Something else?", answer: "Ask your office. They can see every report and change the company's settings." },
];

/** Me › Help: short answers for the field. */
export default async function HelpPage() {
  const { enabled } = await reportContext();
  if (!enabled) return <ModuleOff />;
  return (
    <ScreenTransition>
      <div className="mx-auto flex w-full max-w-xl flex-col gap-3.5">
        <div className="max-lg:hidden"><PageHeader title="Help" /></div>
        {ANSWERS.map((item) => (
          <section key={item.question} className="rounded-panel border border-hairline bg-surface p-4">
            <h2 className="text-[15px] font-bold text-ink">{item.question}</h2>
            <p className="mt-1 text-body-md text-ink-2">{item.answer}</p>
          </section>
        ))}
      </div>
    </ScreenTransition>
  );
}
