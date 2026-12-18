"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoMark } from "./logo";

const LINKS = [
  { href: "/platform", label: "Platform" },
  { href: "/product", label: "Product" },
  { href: "/demo", label: "Demo" },
  { href: "/trades", label: "Trades" },
  { href: "/pricing", label: "Pricing" },
  { href: "/modules/technical-reports", label: "Field Reports" },
] as const;

/** The public header from the approved mockup, inside the gradient frame. Below 1024px the links move into a drawer. */
export function SiteNav() {
  const pathname = usePathname() ?? "/";
  // The drawer belongs to the page it was opened on, so moving to another page closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpenOn(null);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);
  const current = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined);
  return (
    <>
      <nav className="nav wrap" aria-label="Main">
        <Link className="logo" href="/">
          <LogoMark />
          Service Pacts
        </Link>
        <ul>
          {LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} aria-current={current(link.href)}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="right">
          <Link className="btn glass sm signin" href="/login">
            Sign in
          </Link>
          <Link className="btn dark sm" href="/register">
            Get started
          </Link>
          <button className="menu-btn" type="button" aria-label="Open menu" aria-expanded={open} aria-controls="rd-drawer" onClick={() => setOpen(true)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </div>
      </nav>
      <div id="rd-drawer" className={`drawer${open ? " open" : ""}`} onClick={(event) => event.target === event.currentTarget && setOpen(false)}>
        {open && (
          <div className="sheet" role="dialog" aria-label="Menu">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
                {link.label}
              </Link>
            ))}
            <Link href="/login" onClick={() => setOpen(false)}>
              Sign in
            </Link>
            <Link href="/register" onClick={() => setOpen(false)}>
              Get started
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
