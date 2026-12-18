"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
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
        <Link href={item.href} className="flex min-h-11 items-start gap-3 rounded-xl p-2.5 hover:bg-ground focus:bg-ground">
          <Icon aria-hidden="true" className="mt-0.5 size-[18px] shrink-0 text-radiant-3" strokeWidth={1.8} />
          <span className="flex flex-col gap-0.5">
            <span className="text-body-md font-semibold text-ink">{item.name}</span>
            <span className="text-body-md leading-snug text-ink-2">{item.summary}</span>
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

/** True once the page has scrolled past the top, so the header can take a frosted white ground off the gradient. */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return scrolled;
}

/**
 * The public header: clear over the page's gradient frame, frosted white once the page scrolls. The Platform panel lists the
 * agreement capabilities, Field Reports and the platform pages. On a phone everything sits behind a native `<details>` menu.
 */
export function SiteHeader() {
  const isCurrent = useIsCurrent();
  const scrolled = useScrolled();
  const isPlatform = PLATFORM_PATHS.some((path) => isCurrent(path));
  const [hovered, setHovered] = useState<string | null>(null);
  const marked = hovered ?? NAV.find((link) => isCurrent(link.href))?.href ?? null;
  const linkTone = (href: string) => (isCurrent(href) ? "text-ink" : "text-ink/75 hover:text-ink");
  return (
    <header className={`sticky top-0 z-50 text-ink transition-[background-color,box-shadow] duration-300 ${scrolled ? "bg-white/80 shadow-[0_1px_0_rgba(3,7,18,0.06)] backdrop-blur-md" : "bg-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Service Pacts, home" className="flex min-h-11 items-center gap-2.5">
          <ProductMark className="size-8" />
          <span className="text-[17px] font-bold tracking-[-0.02em]">Service Pacts</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex" onPointerLeave={() => setHovered(null)}>
          <NavigationMenu viewport={false} className="static flex-none">
            <NavigationMenuList>
              <NavigationMenuItem className="static">
                <NavigationMenuTrigger
                  className={`h-11 rounded-lg bg-transparent px-3 text-body-md font-medium hover:bg-ink/5 focus:bg-ink/5 data-open:bg-ink/5 data-open:hover:bg-ink/5 data-open:focus:bg-ink/5 ${isPlatform ? "text-ink" : "text-ink/75 hover:text-ink"}`}
                >
                  Platform
                </NavigationMenuTrigger>
                <NavigationMenuContent className="!fixed inset-x-3 !top-16 !mt-0 mx-auto !w-auto max-w-[56rem] !rounded-[1.5rem] border-0 !bg-surface !p-0 !shadow-panel ring-1 ring-ink/5">
                  <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                    <div className="flex flex-col gap-2 p-5">
                      <p className="eyebrow px-2.5 text-ink-2">Service agreements</p>
                      <ul className="grid grid-cols-2 gap-1">
                        {PLATFORM_CAPABILITIES.map((item) => (
                          <MenuEntry key={item.id} item={item} />
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-col gap-2 border-l border-ink/5 bg-ground/70 p-5">
                      <p className="eyebrow px-2.5 text-ink-2">Add-on module</p>
                      <ul>
                        <MenuEntry item={FIELD_REPORTS} />
                      </ul>
                      <p className="eyebrow mt-2 px-2.5 text-ink-2">Platform</p>
                      <ul>
                        {PLATFORM_FOUNDATION.map((item) => (
                          <MenuEntry key={item.id} item={item} />
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-6 border-t border-ink/5 px-7 py-3 text-body-md font-semibold">
                    <NavigationMenuLink asChild>
                      <Link href={"/platform"} className="inline-flex min-h-11 items-center text-ink hover:text-ink-2">
                        Platform overview
                      </Link>
                    </NavigationMenuLink>
                    <NavigationMenuLink asChild>
                      <Link href={"/product"} className="inline-flex min-h-11 items-center text-ink hover:text-ink-2">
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
              className={`relative inline-flex min-h-11 items-center rounded-lg px-3 text-body-md font-medium transition-colors ${linkTone(link.href)}`}
            >
              {marked === link.href && <motion.span layoutId="nav-mark" aria-hidden="true" className="absolute inset-0 -z-10 rounded-lg bg-white/50 ring-1 ring-ink/5" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-full bg-white/20 px-4 text-body-md font-semibold text-ink ring-1 ring-ink/10 ring-inset hover:bg-white/50">
            Sign in
          </Link>
          <Link href="/register" className="hidden min-h-11 items-center rounded-full bg-ink px-5 text-body-md font-semibold text-surface shadow-[inset_0_2px_rgba(255,255,255,0.15)] hover:bg-ink/85 sm:inline-flex">
            Get started
          </Link>
          <details className="group relative lg:hidden">
            <summary aria-label="Menu" className="flex size-11 cursor-pointer list-none items-center justify-center rounded-xl bg-white/30 text-ink hover:bg-white/60 [&::-webkit-details-marker]:hidden">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round">
                <path d="M3 6h14M3 10h14M3 14h14" className="group-open:hidden" />
                <path d="m5 5 10 10M15 5 5 15" className="hidden group-open:block" />
              </svg>
            </summary>
            <nav aria-label="Menu" className="absolute right-0 z-20 mt-2 flex max-h-[calc(100dvh-5rem)] w-[min(20rem,calc(100vw-2rem))] flex-col overflow-y-auto rounded-[1.5rem] bg-surface p-2 text-ink shadow-panel ring-1 ring-ink/5">
              <p className="eyebrow px-3 pt-2 pb-1 text-ink-2">Platform</p>
              {[{ href: "/platform", name: "Platform overview" }, ...PLATFORM_CAPABILITIES, FIELD_REPORTS, ...PLATFORM_FOUNDATION].map((item) => (
                <Link key={item.href} href={item.href} className={`flex min-h-11 items-center rounded-xl px-3 text-[15px] hover:bg-ground ${isCurrent(item.href) ? "font-semibold text-ink" : "text-ink-2"}`}>
                  {item.name}
                </Link>
              ))}
              <div className="my-1 border-t border-ink/5" />
              {NAV.filter((link) => link.href !== "/modules/technical-reports").map((link) => (
                <Link key={link.href} href={link.href} aria-current={isCurrent(link.href) ? "page" : undefined} className={`flex min-h-11 items-center rounded-xl px-3 text-[15px] font-semibold hover:bg-ground ${isCurrent(link.href) ? "text-ink" : "text-ink-2"}`}>
                  {link.label}
                </Link>
              ))}
              <Link href="/register" className="mt-1 flex min-h-11 items-center justify-center rounded-full bg-ink px-3 text-[15px] font-semibold text-surface hover:bg-ink/85">
                Get started
              </Link>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
