import { createElement, type CSSProperties } from "react";

/**
 * A heading whose words rise one by one (the mockup's `.words`). The words are split here, on the server, so the motion script
 * only animates them; screen readers get the whole line from `aria-label`.
 */
export function Words({ as, className, text, style }: { as: "h1" | "h2" | "h3" | "p"; className: string; text: string; style?: CSSProperties }) {
  const words = text.split(" ");
  return createElement(
    as,
    { className, "aria-label": text, style },
    words.flatMap((word, index) => [
      <span key={`w${index}`} aria-hidden="true" style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom", paddingBottom: ".08em" }}>
        <span className="w" style={{ display: "inline-block" }}>
          {word}
        </span>
      </span>,
      index < words.length - 1 ? " " : null,
    ]),
  );
}
