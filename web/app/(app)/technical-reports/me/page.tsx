import type { Metadata } from "next";
import { ScreenTransition } from "@/components/shell/screen-transition";
import { availableModules, fieldReportsAccess, fieldReportsNav } from "@/components/shell/modules";
import { roleLabel } from "@/components/shell/sidebar-account";
import { signOutAction } from "../../actions";
import { ModuleOff } from "../_components/list-view";
import { nameFromEmail } from "../_components/state";
import { reportContext } from "../_data-access/reports";
import { MeScreen } from "./_components/me-screen";

export const metadata: Metadata = { title: "Me" };

/**
 * The Me tab of the technician app (SP-10, approved mockup): who is signed in, the microphone and glasses, installing the app, help
 * and signing out. Owners and admins also get the other module and the office pages that have no tab.
 */
export default async function MePage() {
  const { member, enabled } = await reportContext();
  if (!enabled) return <ModuleOff />;
  const role = member.billingRole ?? member.role;
  const isTechnician = member.role === "technician";
  const otherModules = availableModules({ enabled: true, technicianOnly: isTechnician }).filter((module) => module.id !== "field-reports").map(({ id, name, href }) => ({ id, name, href }));
  const officeLinks = fieldReportsNav(fieldReportsAccess(role))
    .filter((item) => item.href && item.href !== "/technical-reports" && item.href !== "/technical-reports/new")
    .map((item) => ({ label: item.label, href: item.href! }));
  return (
    <ScreenTransition>
      <MeScreen
        name={nameFromEmail(member.email)}
        email={member.email}
        roleText={`${roleLabel(role) ?? "Member"} · ${member.orgName}`}
        otherModules={otherModules}
        officeLinks={officeLinks}
        signOut={signOutAction}
      />
    </ScreenTransition>
  );
}
