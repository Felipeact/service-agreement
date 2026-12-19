import Link from "next/link";
import type { ImportJobView } from "@/application/ports";
import { PageHeader } from "@/components/shell/page-header";
import { DEFAULT_ITEM_WORDS, itemText, type ItemWords } from "@/domain/org-settings";
import { ImportUploader } from "./import-upload";
import { ImportJobList } from "@/components/imports/job-list";
import type { ConfirmState, DiscardState, ExtractState, ReadState, StartState } from "@/components/imports/state";

type ImportPageViewProps = {
  site: { id: string; name: string };
  jobs: ImportJobView[];
  /** The agreement started with the list that is being read here (`?agreement=`), linked back from the top of the page. */
  agreementId?: string;
  /** The writer's actions; absent for a viewer, who sees the jobs only. */
  actions?: {
    start: (formData: FormData) => Promise<StartState>;
    confirm: (jobId: string) => Promise<ConfirmState>;
    discard: (jobId: string) => () => Promise<DiscardState>;
    read: (jobId: string) => Promise<ReadState>;
    extract: (jobId: string) => Promise<ExtractState>;
  };
  words?: ItemWords;
  /** What is left of the month's AI imports, for those who may see usage (owners and admins); absent otherwise. */
  importsLeft?: string | null;
};

/** The import page body: the site, the upload form for writers, then the site's jobs. */
export function ImportPageView({ site, jobs, actions, agreementId, words = DEFAULT_ITEM_WORDS, importsLeft = null }: ImportPageViewProps) {
  return (
    <>
      <PageHeader
        crumbs={
          <>
            <Link href="/sites">Sites</Link>
            <span>/</span>
            <Link href={`/sites/${site.id}`}>{site.name}</Link>
            <span>/</span>
            <span>Import</span>
          </>
        }
        title={itemText("Import equipment", words)}
        subtitle={`Into ${site.name}`}
        action={
          agreementId ? (
            <Link href={`/agreements/${agreementId}`} className="btn white sm">
              Skip to the agreement
            </Link>
          ) : undefined
        }
      />
      {agreementId && (
        <section aria-label="Your agreement" className="box in-box">
          <p className="m-0 text-[14px] text-[var(--ink2)]">{itemText("Your agreement is started. Finish reading the equipment list here, add it to the site, then continue.", words)}</p>
        </section>
      )}
      {actions && (
        <section className="flex flex-col gap-3">
          <h2 className="sr-only">{itemText("Import equipment list", words)}</h2>
          {importsLeft && (
            <p data-imports-left="" className="text-body-md text-ink-2">
              {importsLeft}. Reading a list uses one, and it carries on in the background if you leave the page.
            </p>
          )}
          <ImportUploader start={actions.start} confirm={actions.confirm} read={actions.read} />
        </section>
      )}
      <section className="flex flex-col gap-3">
        <h2 className="text-[15px] font-semibold">Imported lists</h2>
        <ImportJobList words={words} jobs={jobs} discard={actions?.discard} read={actions && ((jobId) => () => actions.read(jobId))} extract={actions?.extract} />
      </section>
    </>
  );
}
