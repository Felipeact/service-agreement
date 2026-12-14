import { ProductMark } from "@/components/ui/product-mark";
import { CONNECTIONS } from "./concept-copy";

/** One connected tool, with a dashed lead toward the hub on wide screens. */
function Node({ name, text, side }: { name: string; text: string; side: "left" | "right" }) {
  const lead = side === "left" ? "lg:after:left-full" : "lg:after:right-full";
  return (
    <li className={`relative flex flex-col gap-1 rounded-card border border-hairline bg-surface p-5 shadow-card lg:after:absolute lg:after:top-1/2 lg:after:w-10 lg:after:border-t-2 lg:after:border-dashed lg:after:border-action-glow ${lead}`}>
      <span className="text-[15px] font-semibold text-ink">{name}</span>
      <span className="text-[13px] leading-relaxed text-ink-2">{text}</span>
    </li>
  );
}

/**
 * Concept B's connections (after servicetitan.com's integrations diagram): the product in the middle and the four
 * things it works with around it. Only what is built is drawn.
 */
export function ConnectionHub() {
  const [first, second, third, fourth] = CONNECTIONS;
  return (
    <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-10">
      <ul className="order-2 flex flex-col gap-6 lg:order-1">
        <Node {...first} side="left" />
        <Node {...second} side="left" />
      </ul>
      <div className="order-1 mx-auto flex size-40 flex-col items-center justify-center gap-3 rounded-[32px] bg-action text-surface shadow-float lg:order-2 lg:size-48">
        <ProductMark className="size-14 rounded-2xl ring-4 ring-surface/30" />
        <span className="text-[15px] font-semibold">Service Pacts</span>
      </div>
      <ul className="order-3 flex flex-col gap-6">
        <Node {...third} side="right" />
        <Node {...fourth} side="right" />
      </ul>
    </div>
  );
}
