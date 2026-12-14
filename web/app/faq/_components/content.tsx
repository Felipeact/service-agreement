import { FAQS } from "@/components/site/content";
import { FAQ_GROUPS } from "@/components/site/company-copy";
import { ActionLink, Band, ClosingBand, PageOpening, SitePage } from "@/components/site/sheet/blocks";
import { FaqList } from "@/components/site/sheet/faq";

/** The FAQ (`/faq`): the questions in their groups, then any not grouped. */
export function Content() {
  const listed = new Set(FAQ_GROUPS.flatMap((group) => group.questions));
  const groups = [...FAQ_GROUPS.map((group) => ({ title: group.title, items: FAQS.filter((faq) => group.questions.includes(faq.q)) })), { title: "More", items: FAQS.filter((faq) => !listed.has(faq.q)) }].filter((group) => group.items.length > 0);
  return (
    <SitePage>
      <PageOpening title="Questions, answered plainly" text="If yours is not here, write to us from the contact page and a person answers.">
        <ActionLink href="/contact" tone="ghost">
          Contact us
        </ActionLink>
      </PageOpening>
      <Band tone="surface" label="Questions">
        <div className="flex flex-col gap-14">
          {groups.map((group) => (
            <div key={group.title} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:gap-16">
              <h2 className="text-[26px] leading-tight font-extrabold tracking-[-0.035em] lg:sticky lg:top-24 lg:self-start">{group.title}</h2>
              <FaqList items={group.items} />
            </div>
          ))}
        </div>
      </Band>
      <ClosingBand title="See it with your own list." />
    </SitePage>
  );
}
