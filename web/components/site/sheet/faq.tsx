import type { Faq } from "@/components/site/content";

/** Questions as native disclosures: the question in strong type, a plus that turns when open. Works without script. */
export function FaqList({ items }: { items: readonly Faq[] }) {
  return (
    <ul className="flex flex-col border-t-2 border-ink">
      {items.map((item) => (
        <li key={item.q} className="border-b border-line-strong">
          <details className="group [interpolate-size:allow-keywords] motion-safe:[&::details-content]:h-0 motion-safe:[&::details-content]:overflow-hidden motion-safe:[&::details-content]:transition-[height,content-visibility] motion-safe:[&::details-content]:duration-300 motion-safe:[&::details-content]:[transition-behavior:allow-discrete] motion-safe:open:[&::details-content]:h-auto">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-[18px] font-bold tracking-[-0.02em] [&::-webkit-details-marker]:hidden">
              {item.q}
              <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 shrink-0 fill-none stroke-current text-action transition-transform duration-200 group-open:rotate-45" strokeWidth="2" strokeLinecap="round">
                <path d="M10 4v12M4 10h12" />
              </svg>
            </summary>
            <p className="max-w-[68ch] pb-6 text-[15px] leading-relaxed text-ink-nav">{item.a}</p>
          </details>
        </li>
      ))}
    </ul>
  );
}
