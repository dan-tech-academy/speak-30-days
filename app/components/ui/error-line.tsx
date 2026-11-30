import type { ReactNode } from "react";

/**
 * The one error line of the app (owner, 2026-11-30): LoginCodeError's notice, an alert circle and a
 * bold sentence drawn in ink on the neutral notice tile, never in red. A field's error sits right
 * under the field, which points at it with `aria-describedby`; any other failure sits right above the
 * action that tries again.
 */
export function ErrorLine({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="notice lg-alert" role="alert">
      <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 7.5v5.5M12 16.5v.01"></path></svg>
      <span className="strong">{children}</span>
    </p>
  );
}
