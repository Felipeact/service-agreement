import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** The type-scale tokens in globals.css: tell the merger they are font sizes, not colours, so `text-label-sm text-ink-2` keeps both. */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["label-sm", "body-md", "body-lg", "headline-md", "headline-lg"] }],
    },
  },
});

/** Joins conditional class names and resolves Tailwind conflicts (the last one wins). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
