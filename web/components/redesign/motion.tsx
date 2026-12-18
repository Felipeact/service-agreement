"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** The mockup's one curve: quick out, long settle. */
const EASE = "cubic-bezier(.16,1,.3,1)";
const MOVERS = ".words,.rise,.grow-x,.grow-y,.pop,.fade,.draw,.wave,.count";
const money = (n: number) => "$" + Math.round(n).toLocaleString("en-CA");
const delayOf = (el: Element) => (parseFloat(getComputedStyle(el).getPropertyValue("--d")) || 0) * 1000;

/** Plays one piece once, the first time it comes into view: exactly the motion of the approved mockup (docs/redesign-mockup/app.js). */
function play(el: HTMLElement) {
  const d = delayOf(el);
  const has = (name: string) => el.classList.contains(name);
  if (has("words")) el.querySelectorAll<HTMLElement>(".w").forEach((w, i) => w.animate([{ transform: "translateY(105%)" }, { transform: "none" }], { duration: 800, delay: d + i * 50, easing: EASE, fill: "backwards" }));
  if (has("rise")) el.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: d, easing: EASE, fill: "backwards" });
  if (has("grow-x")) el.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 900, delay: d, easing: EASE, fill: "backwards" });
  if (has("grow-y")) el.animate([{ transform: "scaleY(0)", transformOrigin: "bottom" }, { transform: "none", transformOrigin: "bottom" }], { duration: 700, delay: d, easing: EASE, fill: "backwards" });
  if (has("pop")) {
    el.style.transformBox = "fill-box";
    el.style.transformOrigin = "center";
    el.animate([{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "none" }], { duration: 450, delay: d + 900, easing: EASE, fill: "backwards" });
  }
  if (has("fade")) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: d + 600, fill: "backwards" });
  if (has("draw")) {
    const len = el instanceof SVGGeometryElement ? el.getTotalLength() : 300;
    el.animate([{ strokeDasharray: `${len}`, strokeDashoffset: `${len}` }, { strokeDasharray: `${len}`, strokeDashoffset: "0" }], { duration: 1400, delay: d, easing: "ease-in-out", fill: "backwards" });
  }
  if (has("wave")) el.animate([{ transform: "scaleY(.35)" }, { transform: "scaleY(1)" }, { transform: "scaleY(.35)" }], { duration: 1200, delay: d, iterations: Infinity, easing: "ease-in-out" });
  if (has("count")) {
    const value = Number(el.dataset.v);
    const asMoney = el.dataset.f === "$" || (!el.dataset.f && (el.textContent ?? "").startsWith("$"));
    const final = el.textContent;
    const start = performance.now() + d;
    const show = (n: number) => (el.textContent = asMoney ? money(n) : String(Math.round(n)));
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 1100));
      if (t >= 1) el.textContent = final;
      else {
        show(value * (1 - (1 - t) ** 4));
        requestAnimationFrame(step);
      }
    };
    show(0);
    requestAnimationFrame(step);
  }
}

/** The monthly/annual switch of the plans (the mockup's `#billing`): moves the knob and shows annual prices at 20% off. */

/**
 * Runs the approved mockup's motion and small behaviours over the `.rd` page: pieces play once as they come into view (nothing
 * moves under reduced motion), the plans' billing switch, and segmented buttons. Mounted once per page; re-runs on navigation.
 */
export function RedesignMotion() {
  const pathname = usePathname();
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".rd");
    if (!root) return;
    const onSeg = (event: Event) => {
      const seg = (event.target as HTMLElement).closest<HTMLElement>(".seg button");
      if (seg && !seg.closest(".rd-live")) seg.parentElement?.querySelectorAll("button").forEach((button) => button.setAttribute("aria-pressed", String(button === seg)));
    };
    root.addEventListener("click", onSeg);
    let watcher: IntersectionObserver | undefined;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      watcher = new IntersectionObserver(
        (entries) =>
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              watcher?.unobserve(entry.target);
              play(entry.target as HTMLElement);
            }
          }),
        { threshold: 0.15 },
      );
      root.querySelectorAll(MOVERS).forEach((el) => watcher?.observe(el));
    }
    return () => {
      root.removeEventListener("click", onSeg);
      watcher?.disconnect();
    };
  }, [pathname]);
  return null;
}
