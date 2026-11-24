"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getLocale, type Locale } from "@/lib/i18n";
import { CameraIcon } from "./icons";

export function Landing() {
  const [locale, setLocale] = useState<Locale>("vi");
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    setLocale(getLocale());
    document.documentElement.lang = getLocale();
    fetch("/api/me").then(async (response) => {
      setSignedIn(response.ok);
      if (response.ok && !document.cookie.split(";").some((part) => part.trim().startsWith("s30_locale="))) {
        const { user } = await response.json() as { user: { ui_locale: string } };
        if (user.ui_locale === "en" || user.ui_locale === "vi") {
          setLocale(user.ui_locale);
          document.documentElement.lang = user.ui_locale;
          document.cookie = `s30_locale=${user.ui_locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
        }
      }
    }).catch(() => undefined);
  }, []);
  const vi = locale === "vi";
  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div>
            <span className="eyebrow">{vi ? "THỬ THÁCH 30 NGÀY" : "30-DAY SPEAKING PRACTICE"}</span>
            <h1>{vi ? "Mỗi ngày một phút rưỡi. Tự tin hơn trước camera." : "90 seconds a day. More confident on camera."}</h1>
            <p>{vi
              ? "Một lộ trình cá nhân hóa giúp bạn luyện nói bằng chính câu chuyện của mình — từng ngày, từng video."
              : "A personal speaking plan built around your own story — one short practice at a time."}</p>
            <div className="hero-actions">
              <Link className="button button-primary" href={signedIn ? "/dashboard" : "/login"}>
                {vi ? "Bắt đầu miễn phí" : "Start for free"} <span aria-hidden>　→</span>
              </Link>
              <span className="muted">{vi ? "30 ngày · 90 giây mỗi ngày" : "30 days · 90 seconds a day"}</span>
            </div>
          </div>
          <div className="hero-art" aria-label="30-day plan preview">
            <div className="art-screen">
              <div className="art-title">{vi ? "Lộ trình của bạn" : "Your speaking plan"}</div>
              <div className="art-days">
                {Array.from({ length: 30 }, (_, i) => <span key={i} className={`art-day ${i < 8 ? "active" : ""}`}>{i + 1}</span>)}
              </div>
              <div style={{ marginTop: 25, padding: 15, borderRadius: 13, background: "#f4f8f1", color: "#607467", fontSize: 12 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><CameraIcon size={16} />{vi ? "Hôm nay · 90 giây" : "Today · 90 seconds"}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="feature-row">
        <article className="card feature"><span className="eyebrow">01</span><h3>{vi ? "Lộ trình của riêng bạn" : "Made for your story"}</h3><p>{vi ? "Kịch bản dựa trên persona và mục tiêu thật của bạn." : "A plan shaped around your real persona and goals."}</p></article>
        <article className="card feature"><span className="eyebrow">02</span><h3>{vi ? "Tập trung vào từng ngày" : "One small daily practice"}</h3><p>{vi ? "Mở khóa từng ngày để xây thói quen bền vững." : "Unlock one day at a time and build a lasting habit."}</p></article>
        <article className="card feature"><span className="eyebrow">03</span><h3>{vi ? "Nhìn lại sự tiến bộ" : "See your progress"}</h3><p>{vi ? "Lưu video hoặc audio và xem lại hành trình của mình." : "Save audio or video and revisit your journey."}</p></article>
      </section>
      <footer className="content" style={{ paddingTop: 55, paddingBottom: 28, color: "#718077", fontSize: 13 }}>
        {vi ? "Không cần hoàn hảo. Chỉ cần bắt đầu." : "You don't need to be perfect. Just begin."}
      </footer>
    </>
  );
}
