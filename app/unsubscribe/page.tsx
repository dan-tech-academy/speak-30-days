"use client";

import { useEffect, useState } from "react";
import { useLocale } from "../components/app-providers";

export default function UnsubscribePage() {
  const locale = useLocale();
  const vi = locale === "vi";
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
        <h1 className="section-title">{state === "done"
          ? (vi ? "Đã tắt email nhắc tập" : "Practice reminders are off")
          : (vi ? "Tắt email nhắc tập?" : "Turn off practice reminders?")}</h1>
        {state === "done"
          ? <p className="muted">{vi ? "Bạn sẽ không nhận email nhắc tập nữa." : "You will no longer receive practice reminder emails."}</p>
          : <>
            <p className="muted">{vi
              ? "Xác nhận để ngừng nhận email nhắc tập hằng ngày."
              : "Confirm to stop receiving daily practice reminder emails."}</p>
            <button
              className="button button-primary"
              type="button"
              disabled={!token || state === "saving"}
              onClick={() => void unsubscribe()}
            >
              {state === "saving"
                ? (vi ? "Đang cập nhật…" : "Updating…")
                : (vi ? "Tắt email nhắc tập" : "Turn off reminders")}
            </button>
            {state === "error" && <p className="reminder-status error">{vi
              ? "Không thể cập nhật. Vui lòng thử lại."
              : "Could not update your preference. Please try again."}</p>}
          </>}
      </section>
    </main>
  );
}
