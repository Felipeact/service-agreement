import Link from "next/link";
import type { CustomerDetail, MemberRole } from "@/application/ports";
import { ShowInactiveToggle } from "@/components/records/show-inactive";
import { canWriteRecords } from "@/components/records/state";
import { PageHeader } from "@/components/shell/page-header";
import { SectionPanel } from "@/components/ui/section-panel";
import { StatCard } from "@/components/ui/stat-card";
import type { PipelineStage } from "@/domain/pipeline";
import { formatCad } from "@/lib/money";
import { STAGE_META } from "@/lib/pipeline-stage";

const value = (text: string | null) => text ?? "-";

/** The mockup's pill tone for each pipeline stage. */
const PILL_TONE: Record<PipelineStage, string> = { in_progress: "blue", sent: "violet", accepted: "warn", completed: "ok", refused: "bad" };

function ContactLink({ href, text }: { href: string; text: string | null }) {
  if (!text) return <>-</>;
  return (
    <a href={href} className="relative z-[1] hover:underline">
      {text}
    </a>
  );
}

/** The customer record: contacts, sites and the agreements on those sites. Without a role it is read-only. */
export function CustomerDetailView({
  customer,
  role,
  showInactive = false,
}: {
  customer: CustomerDetail;
  role?: MemberRole;
  /** `?show=inactive`: list deactivated sites too (deactivation door 8). */
  showInactive?: boolean;
}) {
  const canWrite = role !== undefined && canWriteRecords(role);
  const sites = showInactive ? customer.sites : customer.sites.filter((site) => site.active);
  const activeSites = customer.sites.filter((site) => site.active);
  const assets = activeSites.reduce((sum, site) => sum + site.assetCount, 0);
  const priced = customer.agreements.filter((agreement) => agreement.annualCents !== undefined && (agreement.stage === "accepted" || agreement.stage === "completed"));
  const signedCents = priced.reduce((sum, agreement) => sum + (agreement.annualCents ?? 0), 0);
  const openCents = customer.agreements
    .filter((agreement) => agreement.stage === "in_progress" || agreement.stage === "sent")
    .reduce((sum, agreement) => sum + (agreement.annualCents ?? 0), 0);
  return (
    <>
      <PageHeader
        crumbs={
          <>
            <Link href="/customers">Customers</Link>
            <span>/</span>
            <span>{customer.name}</span>
          </>
        }
        title={customer.name}
        badge={customer.active ? undefined : <span className="pill gray">Inactive</span>}
        subtitle={`${customer.agreements.length} ${customer.agreements.length === 1 ? "agreement" : "agreements"} · ${activeSites.length} ${activeSites.length === 1 ? "site" : "sites"}`}
        action={
          canWrite ? (
            <>
              <Link href={`/customers/${customer.id}/edit`} className="btn white sm">
                Edit
              </Link>
              {customer.active && (
                <Link href={`/customers/${customer.id}/sites/new`} className="btn dark sm">
                  Add site
                </Link>
              )}
            </>
          ) : undefined
        }
      />

      <div className="tiles">
        <StatCard label="Signed per year" value={formatCad(signedCents)} note={`${priced.length} ${priced.length === 1 ? "agreement" : "agreements"}`} />
        <StatCard label="Sites" value={String(activeSites.length)} note={`${assets} ${assets === 1 ? "piece" : "pieces"} of equipment`} />
        <StatCard label="Open" value={formatCad(openCents)} note="In progress and sent" />
      </div>

      <div className="split">
        <div className="grid gap-6">
          <SectionPanel
            id="customer-sites"
            title="Sites"
            flush
            action={
              <span className="flex flex-wrap items-center gap-2">
                {customer.sites.length > 0 && <ShowInactiveToggle href={`/customers/${customer.id}`} showing={showInactive} />}
                {canWrite && customer.active && (
                  <Link href={`/customers/${customer.id}/sites/new`} className="btn white sm">
                    Add site
                  </Link>
                )}
              </span>
            }
          >
            {sites.length === 0 ? (
              <p className="in-box text-[14px] text-[var(--ink3)]">{customer.sites.length === 0 ? "No sites yet" : "No active sites."}</p>
            ) : (
              <div className="list-rows">
                {sites.map((site) => (
                  <Link key={site.id} href={`/sites/${site.id}`}>
                    <span>
                      <b>{site.name}</b>
                      {!site.active && <span className="pill gray ml-2">Inactive</span>}
                      <br />
                      <span className="muted">
                        {value(site.address)}
                        {site.contactName ? ` · ${site.contactName}` : ""}
                      </span>
                    </span>
                    <span className="muted whitespace-nowrap">{`${site.assetCount} ${site.assetCount === 1 ? "asset" : "assets"}`}</span>
                  </Link>
                ))}
              </div>
            )}
          </SectionPanel>

          <SectionPanel id="customer-agreements" title="Agreements" flush>
            {customer.agreements.length === 0 ? (
              <p className="in-box text-[14px] text-[var(--ink3)]">No agreements yet</p>
            ) : (
              <div className="list-rows">
                {customer.agreements.map((agreement) => (
                  <Link key={agreement.id} href={`/agreements/${agreement.id}`} data-agreement-row>
                    <span>
                      <b>{agreement.siteName}</b>
                      <br />
                      <span className="muted">
                        {agreement.number ?? "Unnumbered"} · v{agreement.versionNo}
                        {agreement.annualCents !== undefined ? ` · ${formatCad(agreement.annualCents)}/yr` : ""}
                      </span>
                    </span>
                    <span className={`pill ${PILL_TONE[agreement.stage]}`}>{STAGE_META[agreement.stage].label}</span>
                  </Link>
                ))}
              </div>
            )}
          </SectionPanel>
        </div>

        <SectionPanel
          id="customer-contacts"
          title="Contacts"
          flush
          action={
            canWrite ? (
              <Link href={`/customers/${customer.id}/contacts/new`} className="btn white sm">
                Add contact
              </Link>
            ) : undefined
          }
        >
          {customer.contacts.length === 0 ? (
            <p className="in-box text-[14px] text-[var(--ink3)]">No contacts yet</p>
          ) : (
            <div className="list-rows">
              {customer.contacts.map((contact) => (
                <div key={contact.id} className="r">
                  <span className="min-w-0">
                    <b>{contact.name}</b>
                    {(contact.roles ?? []).length > 0 && (
                      <span className="muted block">
                        {(contact.roles ?? []).map((role) => (role.kind === "billing" ? "Billing" : `${role.kind === "approver" ? "Approver" : "Site"} · ${role.site}`)).join(" · ")}
                      </span>
                    )}
                    <span className="muted block truncate">
                      <ContactLink href={`mailto:${contact.email}`} text={contact.email} />
                    </span>
                    <span className="muted block">
                      <ContactLink href={`tel:${contact.phone}`} text={contact.phone} />
                    </span>
                  </span>
                  {canWrite && (
                    <Link href={`/contacts/${contact.id}/edit`} aria-label={`Edit ${contact.name}`} className="muted inline-flex min-h-11 min-w-11 items-center justify-end">
                      Edit
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionPanel>
      </div>
    </>
  );
}
