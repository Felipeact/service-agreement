"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckIcon, ChevronsUpDownIcon, ClipboardCheckIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ProductMark } from "@/components/ui/product-mark";
import { SERVICE_PACTS, activeModule, type AppModule } from "./modules";

type WorkspaceCardProps = {
  /** The signed-in member's company. */
  orgName: string;
  /** The plan's display name ("Pro"); absent when the org has no plan to show. It is the plan of Service Pacts. */
  planName?: string;
  /** Size of the product mark: the drawer and the sidebar use the same one. */
  markClass?: string;
  /** The modules the member can open. With one, the card is not a menu. */
  modules?: AppModule[];
};

/** The mark of a module: the product's own for Service Pacts, a tinted tile for the add-on modules. */
export function ModuleMark({ module, className }: { module: AppModule; className: string }) {
  if (module.id === "service-pacts") return <ProductMark className={`${className} rounded-xl shadow-md shadow-action/20`} />;
  return (
    <span aria-hidden="true" className={`${className} inline-flex shrink-0 items-center justify-center rounded-xl bg-surface text-ink shadow-card ring-1 ring-ink/5 ring-1 ring-blue-100`}>
      <ClipboardCheckIcon className="size-[55%]" />
    </span>
  );
}

function CardFace({ module, orgName, planName, markClass, isMenu }: { module: AppModule; orgName: string; planName?: string; markClass: string; isMenu: boolean }) {
  // The plan belongs to Service Pacts; an add-on module says what it is instead.
  const badge = module.id === "service-pacts" ? planName : "Module";
  return (
    <>
      <ModuleMark module={module} className={markClass} />
      <div className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-body-md leading-tight font-bold text-ink">{module.name}</span>
          {badge && <span className="shrink-0 rounded-full border border-blue-100 bg-action-tint px-2 text-label-sm leading-4 font-semibold text-action-press">{badge}</span>}
        </div>
        <div className="truncate pt-0.5 text-label-sm leading-snug text-ink-2" title={orgName}>{orgName}</div>
      </div>
      {isMenu && <ChevronsUpDownIcon aria-hidden="true" className="size-4 shrink-0 text-ink-2" />}
    </>
  );
}

/**
 * The workspace card at the top of the sidebar and the drawer (docs/DESIGN.md "App Shell"): the module the page belongs to with
 * the company under it. When the company has more than one module the card is the module switcher: Service Pacts, and Field
 * Reports once it is switched on. The card and the sidebar follow the page, so a link into /technical-reports opens Field Reports.
 */
export function WorkspaceCard({ orgName, planName, markClass = "size-9", modules = [SERVICE_PACTS] }: WorkspaceCardProps) {
  const pathname = usePathname();
  const current = activeModule(pathname, modules);
  const CARD = "flex w-full min-w-0 items-center gap-2.5 rounded-xl border border-hairline bg-ground p-2.5";

  if (modules.length < 2) {
    return <div className={CARD}><CardFace module={current} orgName={orgName} planName={planName} markClass={markClass} isMenu={false} /></div>;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`Switch module. Current: ${current.name}`} className={`${CARD} min-h-14 cursor-pointer transition-colors duration-150 outline-none hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action`}>
          <CardFace module={current} orgName={orgName} planName={planName} markClass={markClass} isMenu />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="rounded-xl p-1.5">
        <DropdownMenuLabel className="px-2 py-1.5 text-label-sm font-semibold text-ink-2">Your modules</DropdownMenuLabel>
        {modules.map((module) => (
          <DropdownMenuItem key={module.id} asChild className="min-h-14 cursor-pointer gap-2.5 rounded-lg px-2 py-2">
            <Link href={module.href} aria-current={module.id === current.id ? "true" : undefined}>
              <ModuleMark module={module} className="size-9" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body-md leading-tight font-semibold text-ink">{module.name}</span>
                <span className="truncate pt-0.5 text-label-sm leading-snug text-ink-2">{module.description}</span>
              </span>
              {module.id === current.id && <CheckIcon aria-hidden="true" className="size-4 shrink-0 text-action" />}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
