import type { ReactNode } from "react";
import type { InvitationRow, MemberRole, MemberRow } from "@/application/ports";
import { PageHeader } from "@/components/shell/page-header";
import { Icon, type IconName } from "@/components/ui/icons";
import { SectionPanel } from "@/components/ui/section-panel";
import { StatusPill } from "@/components/ui/status-pill";
import { ROLE_LABELS, isExpired } from "@/domain/members";
import { InvitationControls } from "./invitation-controls";
import { InviteForm } from "./invite-form";
import { RemoveControl, RoleForm } from "./member-controls";
import { canManageMembers, type InviteFormState, type RemoveFormState, type RevokeFormState, type SetRoleFormState } from "./state";

const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Vancouver" });

type Props = {
  members: MemberRow[];
  /** `null` for a member who may not see them (estimator, viewer). */
  invitations: InvitationRow[] | null;
  currentUserId: string;
  role: MemberRole;
  orgName: string;
  now: Date;
  actions: {
    invite: (state: InviteFormState, formData: FormData) => Promise<InviteFormState>;
    revoke: (state: RevokeFormState, formData: FormData) => Promise<RevokeFormState>;
    setRole: (state: SetRoleFormState, formData: FormData) => Promise<SetRoleFormState>;
    remove: (state: RemoveFormState, formData: FormData) => Promise<RemoveFormState>;
  };
};

const ROLE_TONE: Record<MemberRole, string> = { owner: "violet", admin: "blue", estimator: "blue", technician: "gray", viewer: "gray" };

/** A role as the mockup's pill: the owner violet, office roles blue, the rest gray. */
function RolePill({ role }: { role: MemberRole }) {
  return (
    <span data-role={role} className={`pill ${ROLE_TONE[role] ?? "gray"}`}>
      {ROLE_LABELS[role]}
    </span>
  );
}

/** The mockup's dark round avatar with the first two letters of an email, standing in for a photo. */
function Avatar({ email, icon }: { email: string; icon?: IconName }) {
  return (
    <span aria-hidden="true" className="avatar !size-8 !text-[12px]">
      {icon ? <Icon name={icon} className="size-4" /> : email.slice(0, 2).toUpperCase()}
    </span>
  );
}

/** A panel of rows, each a person or an invitation, on the Card shadow. */
function Rows({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col divide-y divide-[var(--line)]">{children}</ul>;
}

/** The Members page body: who is in the org, and for owners and admins the invitations and every control (members-page S1-S4). */
export function MembersView({ members, invitations, currentUserId, role, orgName, now, actions }: Props) {
  const manage = canManageMembers(role);
  return (
    <>
      <PageHeader title="Members" subtitle={`${members.length} ${members.length === 1 ? "member" : "members"} in ${orgName}`} />

      <SectionPanel id="members-people" title="Team" flush>
        <Rows>
          {members.map((member) => {
            const own = member.userId === currentUserId;
            return (
              <li key={member.userId} data-member={member.userId} className="flex flex-col gap-3 px-5 py-[14px] text-[14px]">
                <div className="flex items-center gap-3">
                  <Avatar email={member.email} />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 font-semibold break-all">{member.email}</span>
                      {own && <StatusPill tone="neutral" label="You" />}
                    </span>
                    <span className="text-[13px] text-[var(--ink3)]">{`Joined ${date.format(member.joinedAt)}`}</span>
                  </div>
                  <RolePill role={member.role} />
                </div>
                {manage && !own && (
                  <details className="group border-t border-[var(--line)] pt-1">
                    <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 text-[14px] font-semibold text-[var(--ink)] lg:min-h-9 [&::-webkit-details-marker]:hidden">
                      Manage
                      <Icon name="chevron" className="size-3.5 transition-transform duration-150 group-open:rotate-90" />
                    </summary>
                    <div className="flex flex-col gap-3 pt-2 pb-1 sm:flex-row sm:flex-wrap sm:items-end sm:gap-6">
                      <RoleForm member={member} action={actions.setRole} />
                      <RemoveControl member={member} orgName={orgName} action={actions.remove} />
                    </div>
                  </details>
                )}
              </li>
            );
          })}
        </Rows>
      </SectionPanel>

      {manage && <InviteForm action={actions.invite} />}

      {manage && invitations && (
        <SectionPanel id="members-pending" title="Pending invitations" flush>
          {invitations.length === 0 ? (
            <p className="px-5 py-6 text-center text-body-md text-ink-2">No pending invitations.</p>
          ) : (
            <Rows>
              {invitations.map((invitation) => (
                <li key={invitation.id} data-invitation={invitation.id} className="flex flex-col gap-3 px-5 py-[14px] text-[14px]">
                  <div className="flex items-center gap-3">
                    <Avatar email={invitation.email} icon="mail" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="min-w-0 font-semibold break-all">{invitation.email}</span>
                      <span className="flex flex-wrap items-center gap-x-2 text-label-sm text-ink-2">
                        <span>{`Invited ${date.format(invitation.invitedAt)}`}</span>
                        {isExpired(invitation.expiresAt, now) ? (
                          <StatusPill tone="attention" label="Expired" />
                        ) : (
                          <span>{`Expires ${date.format(invitation.expiresAt)}`}</span>
                        )}
                      </span>
                    </div>
                    <RolePill role={invitation.role} />
                  </div>
                  <InvitationControls invitation={invitation} resend={actions.invite} revoke={actions.revoke} />
                </li>
              ))}
            </Rows>
          )}
        </SectionPanel>
      )}
    </>
  );
}
