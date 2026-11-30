"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Dialog } from "./ui/dialog";

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  /** "danger" for a choice that cannot be undone: an alert dialog that starts on the cancel action. */
  tone?: "danger" | "default";
};

type PendingConfirm = ConfirmOptions & {
  id: number;
  resolve: (value: boolean) => void;
};

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

/**
 * Lets any screen ask for a confirmation with `await confirm({...})`. The question is drawn as the
 * artboards' confirmation: the title, an optional line, the confirming action in ink (red is kept
 * for recording) and the cancel action.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<PendingConfirm | null>(null);
  const pendingRef = useRef<PendingConfirm | null>(null);
  const nextIdRef = useRef(0);
  const titleId = useId();
  const messageId = useId();

  const settle = useCallback((accepted: boolean) => {
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;
    setRequest(null);
    pending.resolve(accepted);
  }, []);

  const confirm = useCallback<Confirm>((options) => {
    if (pendingRef.current) settle(false);
    return new Promise<boolean>((resolve) => {
      const next = { ...options, id: ++nextIdRef.current, resolve };
      pendingRef.current = next;
      setRequest(next);
    });
  }, [settle]);

  useEffect(() => () => {
    pendingRef.current?.resolve(false);
    pendingRef.current = null;
  }, []);

  // A question belongs to the screen that asked it: leaving that screen (Back, a link) answers "no".
  const pathname = usePathname();
  useEffect(() => {
    settle(false);
  }, [pathname, settle]);

  const danger = request?.tone === "danger";

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && (
        // The kit styles only what sits inside an .s30 root, and this dialog renders outside the screen's root.
        <div className="s30">
          <Dialog
            key={request.id}
            role={danger ? "alertdialog" : "dialog"}
            labelledBy={titleId}
            describedBy={request.message ? messageId : undefined}
            onClose={() => settle(false)}
          >
            <div className="stack" style={{ "--gap": "8px" }}>
              <h2 id={titleId} className="display" style={{ fontSize: "19px", lineHeight: "1.3", textWrap: "pretty" }}>
                {request.title}
              </h2>
              {request.message && <p id={messageId} className="muted">{request.message}</p>}
            </div>
            <div className="stack" style={{ "--gap": "10px" }}>
              <button className="btn btn-ink btn-lg btn-block" type="button" autoFocus={!danger} onClick={() => settle(true)}>
                {request.confirmLabel}
              </button>
              <button className="btn btn-line btn-lg btn-block" type="button" autoFocus={danger} onClick={() => settle(false)}>
                {request.cancelLabel}
              </button>
            </div>
          </Dialog>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm must be used within ConfirmProvider");
  return confirm;
}
