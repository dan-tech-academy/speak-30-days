/**
 * The drawn on/off switch. It is decorative: the element around it carries the semantics, as on
 * the artboards (a button with `role="switch"` and `aria-checked`, or a label around a visually
 * hidden checkbox).
 */
export function Switch({ on }: { on: boolean }) {
  return <span className={on ? "switch is-on" : "switch"} aria-hidden="true"></span>;
}
