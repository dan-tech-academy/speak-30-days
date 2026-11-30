import "react";

// The kit's markup sets custom properties inline, for example `style={{ "--gap": "14px" }}`.
declare module "react" {
  interface CSSProperties {
    [customProperty: `--${string}`]: string | number | undefined;
  }
}
