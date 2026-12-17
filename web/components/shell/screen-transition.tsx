import { ViewTransition, type ReactNode } from "react";

/**
 * One screen of the Field Reports app (SP-10). A link tagged `nav-forward` slides the next screen in from the right and one tagged
 * `nav-back` from the left; any other change (a tab, a refresh, the browser's own back) just swaps. The slide only plays below
 * 1024px and never under reduced motion (globals.css). Wrap the page's content in its page.tsx: layouts persist, so they never animate.
 */
export function ScreenTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
      exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
