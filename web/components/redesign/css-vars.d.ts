import "react";

// The mockup passes its animation delays and bar sizes as CSS custom properties (style={{ "--d": ".3s" }}).
declare module "react" {
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined;
  }
}
