import type { Metadata } from "next";
import { MoreScreen } from "./_components/content";

export const metadata: Metadata = { title: "More" };

/**
 * The More tab of the phone and tablet app (SP-22). The member and their menu come from the signed-in shell, which has already checked
 * the session (MemberGate), so the page reads nothing itself.
 */
export default function MorePage() {
  return <MoreScreen />;
}
