import { ViewTransition, type ReactNode } from "react";

/** The transitions a link can ask for; anything else (a refresh, the browser's own back) just swaps. */
const TYPES = { "nav-forward": "nav-forward", "nav-back": "nav-back", "nav-tab": "nav-tab", "nav-up": "nav-up", default: "none" };

/**
 * One screen of the Field Reports app (SP-10, SP-21). A link tagged `nav-forward` pushes the next screen in from the right, `nav-back`
 * takes it away to the right, `nav-tab` fades between tabs and `nav-up` raises a new report from the bottom. They only play below
 * 1024px and never under reduced motion (globals.css). Wrap the page's content in its page.tsx: layouts persist, so they never animate.
 */
export function ScreenTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={TYPES}
      exit={TYPES}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
