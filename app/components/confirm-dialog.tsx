"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: "danger" | "default";
};

type PendingConfirm = ConfirmOptions & {
  id: number;
  resolve: (value: boolean) => void;
};

type ConfirmContextValue = {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<PendingConfirm | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const pendingRef = useRef<PendingConfirm | null>(null);
  const nextIdRef = useRef(0);

  const settle = useCallback((accepted: boolean) => {
    const pending = pendingRef.current;
    if (!pending) return;

    pendingRef.current = null;
    if (dialogRef.current?.open) dialogRef.current.close();
    setRequest(null);
    pending.resolve(accepted);
  }, []);

  const confirm = useCallback((options: ConfirmOptions) => {
    if (pendingRef.current) settle(false);

    return new Promise<boolean>((resolve) => {
      const next = { ...options, id: ++nextIdRef.current, resolve };
      pendingRef.current = next;
      setRequest(next);
    });
  }, [settle]);

  useEffect(() => {
    if (!request || !dialogRef.current) return;

    if (!dialogRef.current.open) dialogRef.current.showModal();
    (request.tone === "danger" ? cancelButtonRef : confirmButtonRef).current?.focus();
  }, [request]);

  useEffect(() => () => {
    pendingRef.current?.resolve(false);
    pendingRef.current = null;
  }, []);

  const value = useMemo(() => ({ confirm }), [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <dialog
        ref={dialogRef}
        className="confirm-dialog"
        role={request?.tone === "danger" ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby={request?.message ? "confirm-dialog-message" : undefined}
        onCancel={(event) => {
          event.preventDefault();
          settle(false);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) settle(false);
        }}
      >
        {request && (
          <div className="confirm-dialog-panel">
            <h2 className="confirm-dialog-title" id="confirm-dialog-title">{request.title}</h2>
            {request.message && <p className="confirm-dialog-message" id="confirm-dialog-message">{request.message}</p>}
            <div className="confirm-dialog-actions">
              <button ref={cancelButtonRef} className="button button-secondary" type="button" onClick={() => settle(false)}>
                {request.cancelLabel}
              </button>
              <button
                ref={confirmButtonRef}
                className={`button ${request.tone === "danger" ? "button-danger" : "button-primary"}`}
                type="button"
                onClick={() => settle(true)}
              >
                {request.confirmLabel}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error("useConfirm must be used within ConfirmProvider");
  return context.confirm;
}
