import type { Metadata } from "next";
import { Crumbs, PageHeader } from "@/components/shell/page-header";
import { isUuid } from "@/domain/imports";
import { SavedPreview } from "../../_components/saved-preview";
import { loadTemplatePreview } from "../../_data-access/templates";

export const metadata: Metadata = { title: "Template preview" };

/**
 * The preview page of an agreement template's saved version (rich-templates), for any member: the real PDF on sample data or on one
 * of the org's agreements (`?agreement=<id>`). Owners and admins get an Edit button.
 */
export default async function TemplatePreviewPage({ params, searchParams }: PageProps<"/templates/[templateId]/preview">) {
  const { templateId } = await params;
  const { agreement } = await searchParams;
  const agreementId = typeof agreement === "string" && isUuid(agreement) ? agreement : null;
  const { template, canEdit, agreements } = await loadTemplatePreview(templateId);
  return (
    <>
      <PageHeader crumbs={<Crumbs trail={[{ href: "/templates", label: "Templates" }, { href: `/templates/${template.id}`, label: template.body.name }]} current={"Preview"} />} title="Preview" subtitle={`${template.body.name}, version ${template.versionNo}, as the customer receives it.`} />
      <SavedPreview
        pdfPath={`/templates/${template.id}/preview/pdf`}
        agreements={agreements}
        agreementId={agreementId}
        editHref={canEdit ? `/templates/${template.id}` : null}
        frameTitle="Agreement template PDF"
        note="Marked TEMPLATE PREVIEW on every page. Nothing is saved or sent from here."
      />
    </>
  );
}
