"use client";

import { useEffect, useState } from "react";

/* The page the reminder email's "Turn off reminders" link opens. Its new design (the Unsubscribe
   board) waits for the owner's approval, so it keeps its old markup with the English copy. */
export default function UnsubscribePage() {
  const [token, setToken] = useState("");
  const [state, setState] = useState<"ready" | "saving" | "done" | "error">("ready");

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);

  async function unsubscribe() {
    if (!token || state === "saving") return;
    setState("saving");
    try {
      const response = await fetch(`/api/reminders/unsubscribe?token=${encodeURIComponent(token)}`, {
        method: "POST",
      });
      if (!response.ok) throw new Error("unsubscribe_failed");
      setState("done");
    } catch {
      setState("error");
    }
  }

  return (
    <main className="content">
      <section className="card unsubscribe-card">
        <h1 className="section-title">{state === "done" ? "Practice reminders are off" : "Turn off practice reminders?"}</h1>
        {state === "done"
          ? <p className="muted">You will no longer receive practice reminder emails.</p>
          : <>
            <p className="muted">Confirm to stop receiving daily practice reminder emails.</p>
            <button
              className="button button-primary"
              type="button"
              disabled={!token || state === "saving"}
              onClick={() => void unsubscribe()}
            >
              {state === "saving" ? "Updating…" : "Turn off reminders"}
            </button>
            {state === "error" && <p className="reminder-status error">Could not update your preference. Please try again.</p>}
          </>}
      </section>
    </main>
  );
}
