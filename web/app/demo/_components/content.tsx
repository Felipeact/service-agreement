import { DEMO_VIDEO_POSTER, DEMO_VIDEO_URL } from "@/components/site/content";
import { ActionLink, Band, ClosingBand, GRID, Heading, PageOpening, SitePage, Wrap } from "@/components/site/sheet/blocks";
import { DemoVideo } from "@/components/site/sheet/demo-video";
import { LayDown } from "@/components/site/sheet/effects";
import { StepCarousel } from "./step-carousel";

/** The demo page (`/demo`): the recorded walkthrough on the opening's Night sheet, then the six steps to click through at your own pace. */
export function Content() {
  return (
    <SitePage>
      <PageOpening title="See a deal move from the list to the signature" text="Watch the walkthrough, then step through each part yourself. Everything you see is sample data.">
        <ActionLink href="/register">Try it with your own list</ActionLink>
        <ActionLink href="#steps" tone="ghost">
          Step through it
        </ActionLink>
      </PageOpening>
      {DEMO_VIDEO_URL && (
        <section aria-label="Walkthrough video" className={`bg-night text-surface ${GRID}`}>
          <Wrap className="pb-16 lg:pb-24">
            <LayDown>
              <DemoVideo src={DEMO_VIDEO_URL} poster={DEMO_VIDEO_POSTER} length="1 min 12 s" />
            </LayDown>
          </Wrap>
        </section>
      )}
      <Band tone="ground" id="steps" label="The six steps">
        <Heading title="Or take it one step at a time" text="Each step shows the screen it happens on. Nothing moves until you choose the next one." />
        <StepCarousel />
      </Band>
      <ClosingBand title="Bring a real list next." text="Import the next list a customer sends you and price the year from it." />
    </SitePage>
  );
}
