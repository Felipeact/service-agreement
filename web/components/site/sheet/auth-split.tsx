import Link from "next/link";
import type { ReactNode } from "react";
import { HOSTING_SHORT } from "@/components/site/content";
import { ProductMark } from "@/components/ui/product-mark";
import { Arrive, MotionRoot, OpeningTitle } from "@/components/site/sheet/motion";

/**
 * Sign-in and register in the redesign (SP-37): the gradient frame on one side with the page's line in large type, the live
 * form on a white card on the other. On a phone the gradient sits on top, short. The form's own submit button takes the
 * dark pill of the rest of the site.
 */
export function AuthSplit({ title, text, note, cardTitle, cardText, badge, form, below }: { title: string; text: string; note: string; cardTitle: string; cardText?: string; badge?: string; form: ReactNode; below?: ReactNode }) {
  return (
    <MotionRoot>
      <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] bg-surface text-ink lg:grid-cols-2">
        <section className="relative m-2 flex flex-col justify-between gap-10 overflow-hidden rounded-frame bg-radiant p-6 ring-1 ring-ink/5 ring-inset sm:p-10 lg:p-14">
          <Link href="/" aria-label="Service Pacts, home" className="flex min-h-11 w-fit items-center gap-2.5">
            <ProductMark className="size-8" />
            <span className="text-[17px] font-bold tracking-[-0.02em]">Service Pacts</span>
          </Link>
          <div className="flex flex-col gap-5">
            <OpeningTitle text={title} className="max-w-[14ch] text-[44px] leading-[0.95] font-medium tracking-[-0.045em] text-balance sm:text-[64px] xl:text-[72px]" />
            <Arrive delay={0.35}>
              <p className="max-w-[40ch] text-[18px] leading-[1.45] font-medium text-ink/70">{text}</p>
            </Arrive>
          </div>
          <p className="text-body-md font-medium text-ink/60">{note}</p>
        </section>
        <main className="flex min-w-0 flex-col items-center justify-between gap-6 px-4 py-8 sm:px-8 sm:py-12">
          <div className="w-full max-w-[440px]">
            <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-body-md font-medium text-ink-2 hover:bg-ground hover:text-ink">
              <span aria-hidden="true">←</span>
              <span>Back to Service Pacts</span>
            </Link>
          </div>
          <Arrive delay={0.2} className="my-auto w-full max-w-[440px]">
            <div className="rounded-[1.5rem] bg-surface p-7 shadow-panel ring-1 ring-ink/5 sm:p-9 [&_button[type=submit]]:rounded-full [&_button[type=submit]]:bg-ink [&_button[type=submit]]:shadow-[inset_0_2px_rgba(255,255,255,0.15)] [&_button[type=submit]:hover]:bg-ink/85">
              <div className="mb-5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[26px] leading-snug font-medium tracking-[-0.03em]">{cardTitle}</h2>
                  {badge && <span className="eyebrow rounded-full bg-ground px-2.5 py-1 text-ink-2">{badge}</span>}
                </div>
                {cardText && <p className="text-body-md leading-relaxed text-ink-2">{cardText}</p>}
              </div>
              {form}
            </div>
            {below && <div className="mt-6 flex flex-col items-center gap-1.5 text-center text-body-md text-ink-2">{below}</div>}
          </Arrive>
          <p className="text-body-md font-medium text-ink-2">{HOSTING_SHORT}</p>
        </main>
      </div>
    </MotionRoot>
  );
}
