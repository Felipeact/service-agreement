"use client";

import Link from "next/link";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { PLATFORM_CAPABILITIES, PLATFORM_FOUNDATION, PLATFORM_MODULES, type PlatformItem } from "./platform";

/** One menu entry: an icon tile, the name and its one-line benefit. The whole row is the link. */
function MenuEntry({ item, compact = false }: { item: PlatformItem; compact?: boolean }) {
  const Icon = item.icon;
  return (
    <li>
      <NavigationMenuLink asChild>
        <Link href={item.href} className="flex min-h-11 items-start gap-3 rounded-card p-2.5 hover:bg-action-tint focus:bg-action-tint">
          <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-control bg-action-tint text-action ${compact ? "size-8" : "size-9"}`}>
            <Icon className="size-[18px]" strokeWidth={1.8} />
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="text-[14px] font-semibold text-ink">{item.name}</span>
            <span className="text-[13px] leading-snug text-ink-2">{item.summary}</span>
          </span>
        </Link>
      </NavigationMenuLink>
    </li>
  );
}

/**
 * The header's Platform menu on tablet and desktop (after buildops.com's Platform menu): the agreement capabilities on
 * the left, the add-on module (Field reports) and the platform on a tinted rail on the right, and links to the platform
 * overview and the product tour. Opens on hover, tap, click or keyboard (Radix), and lays itself out under the header
 * at the viewport's width, so it never runs off a tablet screen.
 */
export function PlatformMenu({ isActive }: { isActive: boolean }) {
  return (
    <NavigationMenu viewport={false} className="static flex-none">
      <NavigationMenuList>
        <NavigationMenuItem className="static">
          <NavigationMenuTrigger
            className={`h-11 rounded-control bg-transparent px-2 text-sm hover:bg-transparent focus:bg-transparent data-open:bg-transparent data-open:hover:bg-transparent data-open:focus:bg-transparent ${isActive ? "font-semibold text-blue-600" : "font-medium text-slate-600 hover:text-slate-900"}`}
          >
            Platform
          </NavigationMenuTrigger>
          <NavigationMenuContent className="!fixed inset-x-3 !top-16 !mt-0 !w-auto mx-auto max-w-[56rem] !rounded-panel border border-hairline !bg-surface !p-0 !shadow-panel !ring-0">
            <div className="grid md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
              <div className="flex flex-col gap-3 p-5">
                <p className="px-2.5 text-[13px] font-semibold text-ink-2">Service agreements</p>
                <ul className="grid gap-1 lg:grid-cols-2">
                  {PLATFORM_CAPABILITIES.map((item) => (
                    <MenuEntry key={item.id} item={item} />
                  ))}
                </ul>
                <div className="mt-auto flex flex-wrap gap-x-6 border-t border-dashed border-hairline px-2.5 pt-3">
                  <NavigationMenuLink asChild>
                    <Link href="/platform" className="flex min-h-11 items-center p-0 text-[14px] font-semibold text-action hover:bg-transparent hover:underline focus:bg-transparent">
                      View the platform
                    </Link>
                  </NavigationMenuLink>
                  <NavigationMenuLink asChild>
                    <Link href="/product" className="flex min-h-11 items-center p-0 text-[14px] font-semibold text-ink hover:bg-transparent hover:underline focus:bg-transparent">
                      Take the product tour
                    </Link>
                  </NavigationMenuLink>
                </div>
              </div>
              <div className="flex flex-col gap-5 border-t border-hairline bg-ground p-5 md:rounded-r-panel md:border-t-0 md:border-l">
                <div className="flex flex-col gap-2">
                  <p className="px-2.5 text-[13px] font-semibold text-ink-2">Add-on module</p>
                  <ul>
                    {PLATFORM_MODULES.map((item) => (
                      <MenuEntry key={item.id} item={item} compact />
                    ))}
                  </ul>
                </div>
                <div className="flex flex-col gap-2 border-t border-hairline pt-4">
                  <p className="px-2.5 text-[13px] font-semibold text-ink-2">Platform</p>
                  <ul>
                    {PLATFORM_FOUNDATION.map((item) => (
                      <MenuEntry key={item.id} item={item} compact />
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );
}
