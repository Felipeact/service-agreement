"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { useState } from "react";
import { ScrollRule } from "@/components/site/sheet/effects";
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger } from "@/components/ui/navigation-menu";
import { FIELD_REPORTS, PLATFORM_CAPABILITIES, PLATFORM_FOUNDATION, type PlatformItem } from "@/components/site/platform";
import { ProductMark } from "@/components/ui/product-mark";

/** The links beside the Platform menu, in order. */
const NAV = [
  { href: "/modules/technical-reports", label: "Field Reports" },
  { href: "/trades", label: "Trades" },
  { href: "/demo", label: "Demo" },
  { href: "/pricing", label: "Pricing" },
] as const;

/** Pages that sit under the Platform menu: on these the trigger is marked. */
const PLATFORM_PATHS = ["/platform", "/product", "/developers", "/security"];

/** One entry of the Platform panel: icon, name and its one-line benefit, the whole row a link. */
function MenuEntry({ item }: { item: PlatformItem }) {
  const Icon = item.icon;
  return (
    <li>
      <NavigationMenuLink asChild>
        <Link href={item.href} className="flex min-h-11 items-start gap-3 rounded-card p-2.5 hover:bg-night-raised focus:bg-night-raised">
          <Icon aria-hidden="true" className="mt-0.5 size-[18px] shrink-0 text-action-glow" strokeWidth={1.8} />
          <span className="flex flex-col gap-0.5">
            <span className="text-body-md font-semibold text-surface">{item.name}</span>
            <span className="text-body-md leading-snug text-night-ink">{item.summary}</span>
          </span>
        </Link>
      </NavigationMenuLink>
    </li>
  );
}

/** True when `href` (a real address) is the page on screen. */
function useIsCurrent() {
  const pathname = usePathname() ?? "";
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The public header: Night, like the hero it sits on, so the page opens as one dark drawing sheet. The Platform panel lists the
 * agreement capabilities, Field Reports and the platform pages. On a phone everything sits behind a native `<details>` menu.
 */
export function SiteHeader() {
  const isCurrent = useIsCurrent();
  const isPlatform = PLATFORM_PATHS.some((path) => isCurrent(path));
  const [hovered, setHovered] = useState<string | null>(null);
  const marked = hovered ?? NAV.find((link) => isCurrent(link.href))?.href ?? null;
  const linkTone = (href: string) => (isCurrent(href) ? "text-surface" : "text-night-ink hover:text-surface");
  return (
    <header className="sticky top-0 z-50 border-b border-night-line bg-night/95 text-surface backdrop-blur">
      <ScrollRule />
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Service Pacts, home" className="flex min-h-11 items-center gap-2.5">
          <ProductMark className="size-8" />
          <span className="text-[17px] font-extrabold tracking-[-0.03em]">Service Pacts</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex" onPointerLeave={() => setHovered(null)}>
          <NavigationMenu viewport={false} className="static flex-none">
            <NavigationMenuList>
              <NavigationMenuItem className="static">
                <NavigationMenuTrigger
                  className={`h-11 rounded-control bg-transparent px-3 text-body-md font-semibold hover:bg-transparent focus:bg-transparent data-open:bg-transparent data-open:hover:bg-transparent data-open:focus:bg-transparent ${isPlatform ? "text-surface" : "text-night-ink hover:text-surface"}`}
                >
                  Platform
                </NavigationMenuTrigger>
                <NavigationMenuContent className="!fixed inset-x-3 !top-16 !mt-0 mx-auto !w-auto max-w-[56rem] !rounded-panel border border-night-line !bg-night !p-0 !shadow-float !ring-0">
                  <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                    <div className="flex flex-col gap-2 p-5">
                      <p className="px-2.5 text-body-md font-semibold text-night-ink">Service agreements</p>
                      <ul className="grid grid-cols-2 gap-1">
                        {PLATFORM_CAPABILITIES.map((item) => (
                          <MenuEntry key={item.id} item={item} />
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-col gap-2 border-l border-night-line bg-night-raised/60 p-5">
                      <p className="px-2.5 text-body-md font-semibold text-night-ink">Add-on module</p>
                      <ul>
                        <MenuEntry item={FIELD_REPORTS} />
                      </ul>
                      <p className="mt-2 px-2.5 text-body-md font-semibold text-night-ink">Platform</p>
                      <ul>
                        {PLATFORM_FOUNDATION.map((item) => (
                          <MenuEntry key={item.id} item={item} />
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-6 border-t border-night-line px-7 py-3 text-body-md font-semibold">
                    <NavigationMenuLink asChild>
                      <Link href={"/platform"} className="inline-flex min-h-11 items-center text-action-glow hover:text-surface">
                        Platform overview
                      </Link>
                    </NavigationMenuLink>
                    <NavigationMenuLink asChild>
                      <Link href={"/product"} className="inline-flex min-h-11 items-center text-action-glow hover:text-surface">
                        How a deal moves
                      </Link>
                    </NavigationMenuLink>
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
          {NAV.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isCurrent(link.href) ? "page" : undefined}
              onPointerEnter={() => setHovered(link.href)}
              className={`relative inline-flex min-h-11 items-center px-3 text-body-md font-semibold transition-colors ${linkTone(link.href)}`}
            >
              {link.label}
              {marked === link.href && <motion.span layoutId="nav-mark" aria-hidden="true" className="absolute inset-x-3 bottom-1.5 h-0.5 bg-action-glow" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <Link href="/login" className="inline-flex min-h-11 items-center px-3 text-body-md font-semibold text-night-ink hover:text-surface">
            Sign in
          </Link>
          <Link href="/register" className="hidden min-h-11 items-center rounded-control bg-action px-4 text-body-md font-semibold text-surface hover:bg-action-hover sm:inline-flex">
            Get started
          </Link>
          <details className="group relative lg:hidden">
            <summary aria-label="Menu" className="flex size-11 cursor-pointer list-none items-center justify-center rounded-control text-surface hover:bg-night-raised [&::-webkit-details-marker]:hidden">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round">
                <path d="M3 6h14M3 10h14M3 14h14" className="group-open:hidden" />
                <path d="m5 5 10 10M15 5 5 15" className="hidden group-open:block" />
              </svg>
            </summary>
            <nav aria-label="Menu" className="absolute right-0 z-20 mt-2 flex max-h-[calc(100dvh-5rem)] w-[min(20rem,calc(100vw-2rem))] flex-col overflow-y-auto rounded-panel border border-night-line bg-night p-2 shadow-float">
              <p className="px-3 pt-2 pb-1 text-body-md font-semibold text-night-ink">Platform</p>
              {[{ href: "/platform", name: "Platform overview" }, ...PLATFORM_CAPABILITIES, FIELD_REPORTS, ...PLATFORM_FOUNDATION].map((item) => (
                <Link key={item.href} href={item.href} className={`flex min-h-11 items-center rounded-control px-3 text-[15px] hover:bg-night-raised ${isCurrent(item.href) ? "font-semibold text-surface" : "text-night-ink"}`}>
                  {item.name}
                </Link>
              ))}
              <div className="my-1 border-t border-night-line" />
              {NAV.filter((link) => link.href !== "/modules/technical-reports").map((link) => (
                <Link key={link.href} href={link.href} aria-current={isCurrent(link.href) ? "page" : undefined} className={`flex min-h-11 items-center rounded-control px-3 text-[15px] font-semibold hover:bg-night-raised ${isCurrent(link.href) ? "text-surface" : "text-night-ink"}`}>
                  {link.label}
                </Link>
              ))}
              <Link href="/register" className="mt-1 flex min-h-11 items-center justify-center rounded-control bg-action px-3 text-[15px] font-semibold text-surface hover:bg-action-hover">
                Get started
              </Link>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
