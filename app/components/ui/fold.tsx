import type { CSSProperties, ReactNode } from "react";
import { ChevronDownIcon } from "./icons";

/**
 * A fold (`details.fold`): the summary ends with the chevron the kit turns when the fold is open.
 * `children` is the body, usually an element with the class "fold-body".
 */
export function Fold({
  summary,
  open,
  className,
  chevronClassName,
  style,
  children,
}: {
  summary: ReactNode;
  /** Open when first shown; the person can then open and close it. */
  open?: boolean;
  /** Classes after "fold", such as a screen's own fold class. */
  className?: string;
  /** Classes after "ic" on the chevron, such as "faint". */
  chevronClassName?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <details className={className ? `fold ${className}` : "fold"} open={open} style={style}>
      <summary>
        {summary}
        <ChevronDownIcon className={chevronClassName} />
      </summary>
      {children}
    </details>
  );
}
