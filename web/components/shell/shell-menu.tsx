"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SideItem } from "@/components/redesign/app-side";
import type { AppModule } from "./modules";

/** What the shell knows about the member and their menu, for the More screen on a phone (SP-22): it lists the same places as the sidebar. */
export type ShellMenu = {
  orgName: string;
  email: string;
  role?: string;
  /** The sidebar's items and its foot (Settings, Members, Billing). */
  items: SideItem[];
  foot: SideItem[];
  /** The apps the member has, and the one this page belongs to. */
  modules: AppModule[];
  current: AppModule;
  signOut: () => Promise<void>;
};

const ShellMenuContext = createContext<ShellMenu | null>(null);

export function ShellMenuProvider({ menu, children }: { menu: ShellMenu; children: ReactNode }) {
  return <ShellMenuContext.Provider value={menu}>{children}</ShellMenuContext.Provider>;
}

/** The shell's menu; null outside the signed-in shell. */
export function useShellMenu(): ShellMenu | null {
  return useContext(ShellMenuContext);
}
