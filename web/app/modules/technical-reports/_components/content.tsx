import { FIELD_REPORTS_ASSISTANT, FIELD_REPORTS_SALES_LINK, FIELD_REPORTS_STEPS, FIELD_REPORTS_TRUST, FIELD_REPORTS_WAYS } from "@/components/site/field-reports-copy";
import { AssistantMock, ReportMock } from "@/components/site/mock-ui";
import { FIELD_REPORTS } from "@/components/site/platform";
import { ActionLink, Band, ClosingBand, Heading, PageOpening, RuledList, SitePage } from "@/components/site/sheet/blocks";
import { StaggerItem, StaggerList, VoiceWave } from "@/components/site/sheet/effects";
import { DrawnRule } from "@/components/site/sheet/motion";

/** The Field Reports module page (`/modules/technical-reports`). Only what is built today. */
export function Content() {
  return (
    <SitePage>
      <PageOpening title="Service reports finished before the technician leaves" text={FIELD_REPORTS.text} aside={
          <div className="mx-auto flex w-full max-w-md flex-col gap-4">
            <AssistantMock />
            <VoiceWave />
          </div>
        }>
        <ActionLink href={FIELD_REPORTS_SALES_LINK}>Contact sales</ActionLink>
        <ActionLink href="/platform#field-reports" tone="ghost">
          See it in the platform
        </ActionLink>
      </PageOpening>
      <Band tone="surface" label="From the job to the client's inbox">
        <Heading title="From the job to the client's inbox" />
        <ol className="grid gap-x-10 gap-y-10 lg:grid-cols-3">
          {FIELD_REPORTS_STEPS.map((step, index) => (
            <li key={step.title} className="relative flex flex-col gap-3 pt-5">
              <DrawnRule delay={index * 0.15} />
              <span aria-hidden="true" className="text-[56px] leading-none font-extrabold tracking-[-0.05em] text-line-strong tabular-nums">{index + 1}</span>
              <h3 className="text-[22px] font-extrabold tracking-[-0.03em]">{step.title}</h3>
              <p className="text-[15px] leading-relaxed text-ink-nav">{step.text}</p>
            </li>
          ))}
        </ol>
      </Band>
      <Band tone="ground" label="Talk it through, hands free">
        <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-10">
            <Heading title="Talk it through, hands free" text="Pacts, the voice assistant, listens while you work and writes the draft for you. It runs in the phone's browser, with nothing to install." />
            <RuledList items={FIELD_REPORTS_ASSISTANT} columns={2} />
          </div>
          <div className="min-w-0 lg:sticky lg:top-24">
            <ReportMock />
          </div>
        </div>
      </Band>
      <Band tone="surface" label="Use it with Service Pacts, or by itself">
        <Heading title="Use it with Service Pacts, or by itself" />
        <StaggerList className="grid gap-4 md:grid-cols-2">
          {FIELD_REPORTS_WAYS.map((way) => (
            <StaggerItem key={way.title} className="flex flex-col gap-3 rounded-panel border border-hairline bg-ground p-8">
              <h3 className="text-[24px] font-extrabold tracking-[-0.03em]">{way.title}</h3>
              <p className="text-[15px] leading-relaxed text-ink-nav">{way.text}</p>
            </StaggerItem>
          ))}
        </StaggerList>
      </Band>
      <Band tone="ground" label="Reports you can stand behind">
        <Heading title="Reports you can stand behind" />
        <RuledList items={FIELD_REPORTS_TRUST} />
      </Band>
      <ClosingBand title="Talk to us about Field Reports." text="Tell us how many technicians you have and whether you already use Service Pacts." href={FIELD_REPORTS_SALES_LINK} action="Contact sales" />
    </SitePage>
  );
}
