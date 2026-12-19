import { LinkButton } from "@/components/ui/link-button";

/**
 * The Contract wording card, in the same grid as the agreement templates (template-editor-v2 AC 36): which wording new contracts use,
 * and for an owner or admin the way into its editor. Everyone else sees the card and no link.
 */
export function ContractWordingCard({ own, canWrite }: { own: boolean; canWrite: boolean }) {
  return (
    <article aria-label="Contract wording" className="tile h-full">
      <div aria-hidden="true" className="thumb-frame">
        <div className="paper">
          <span className="h-[5px] w-1/2 rounded-full bg-[var(--soft2)]" />
          <span className="h-[5px] w-4/5 rounded-full bg-[var(--soft2)]" />
        </div>
      </div>
      <h3 className="m-0 text-[18px] leading-snug font-semibold">Contract wording</h3>
      <p className="d m-0 line-clamp-2">The terms, schedules and signature blocks on the contract a customer signs after accepting an agreement.</p>
      <span className="d">{own ? "Your contract wording" : "Standard contract wording"}</span>
      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        <LinkButton href="/templates/contract/preview" aria-label="Preview contract wording" className="flex-1">
          Preview
        </LinkButton>
        {canWrite && (
          <LinkButton href="/templates/contract" className="flex-1">
            {own ? "Edit" : "Customize"}
          </LinkButton>
        )}
      </div>
    </article>
  );
}
