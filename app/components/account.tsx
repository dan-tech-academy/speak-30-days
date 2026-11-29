"use client";

import Link from "next/link";
import { useState } from "react";
import type { CoachingStatus, ViewerSummary } from "@/lib/practice-data";
import { fromPersonaDraft, toPersonaDraft, type Persona, type PersonaDraft } from "@/lib/persona";
import { formatBytes, languageName } from "@/lib/format";
import { useLocale, useSetLocale, useT } from "./app-providers";
import { useConfirm } from "./confirm-dialog";
import { PersonaFields } from "./persona-fields";
import { BellIcon, GlobeIcon, LogoutIcon, ScrollTextIcon, SparkleIcon, UserIcon } from "./icons";

type PlanSummary = { language: string; start_date: string; completed: number; total: number } | null;

export function Account({
  viewer,
  coaching,
  persona,
  rawText,
  plan,
}: {
  viewer: ViewerSummary;
  coaching: CoachingStatus;
  persona: Persona | null;
  rawText: string;
  plan: PlanSummary;
}) {
  const t = useT();
  const locale = useLocale();
  const setLocale = useSetLocale();
  const confirm = useConfirm();
  const [reminderEnabled, setReminderEnabled] = useState(viewer.reminder_enabled);
  const [reminderHour, setReminderHour] = useState(viewer.reminder_hour);
  const [reminderState, setReminderState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [draft, setDraft] = useState<PersonaDraft | null>(null);
  const [personaState, setPersonaState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [currentPersona, setCurrentPersona] = useState(persona);
  const usage = viewer.storage_quota_bytes ? Math.min(1, viewer.storage_used_bytes / viewer.storage_quota_bytes) : 0;
  const until = viewer.pro_until
    ? new Date(viewer.pro_until).toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", { day: "numeric", month: "long", year: "numeric", timeZone: viewer.timezone })
    : null;

  async function saveReminder(update: { reminder_enabled?: boolean; reminder_hour?: number }) {
    setReminderState("saving");
    try {
      const response = await fetch("/api/preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(update),
      });
      if (!response.ok) throw new Error("save_failed");
      setReminderState("saved");
    } catch {
      setReminderState("error");
    }
  }

  async function savePersona() {
    if (!draft) return;
    setPersonaState("saving");
    try {
      const next = fromPersonaDraft(draft);
      const response = await fetch("/api/persona", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ raw_text: rawText, persona: next }),
      });
      if (!response.ok) throw new Error("save_failed");
      setCurrentPersona(next);
      setDraft(null);
      setPersonaState("saved");
    } catch {
      setPersonaState("error");
    }
  }

  async function signOut() {
    const ok = await confirm({
      title: t("Đăng xuất?", "Sign out?"),
      confirmLabel: t("Đăng xuất", "Sign out"),
      cancelLabel: t("Hủy", "Cancel"),
    });
    if (!ok) return;
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    window.location.assign("/");
  }

  const statusText = (state: "idle" | "saving" | "saved" | "error") => state === "saving"
    ? t("Đang lưu…", "Saving…")
    : state === "saved" ? t("Đã lưu", "Saved") : state === "error" ? t("Không lưu được. Hãy thử lại.", "Couldn't save. Please retry.") : "";

  return (
    <main className="content content-narrow account-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">{t("Tài khoản", "Account")}</span>
          <h1 className="section-title">{currentPersona?.display_name || t("Tài khoản của bạn", "Your account")}</h1>
          <p className="muted">{viewer.email}</p>
        </div>
      </header>

      <section className={`card card-pad account-section membership${viewer.is_pro ? " is-pro" : ""}`} aria-labelledby="membership-title">
        <div className="account-section-head">
          <span className="account-icon"><SparkleIcon size={19} /></span>
          <div>
            <h2 id="membership-title" className="card-title">{viewer.is_pro ? "Pro" : t("Gói miễn phí", "Free plan")}</h2>
            <p className="muted" suppressHydrationWarning>{viewer.is_pro
              ? t(`Nhận xét AI không giới hạn · 50 GB · đến ${until}`, `Unlimited AI feedback · 50 GB · until ${until}`)
              : coaching.unlimited || coaching.remaining > 0
                ? t("Nhận xét AI cho bản ghi đầu tiên · 1 GB lưu trữ", "AI feedback on your first take · 1 GB storage")
                : t("Đã dùng lượt nhận xét AI miễn phí · 1 GB lưu trữ", "Free AI review used · 1 GB storage")}</p>
          </div>
          <Link className={`button button-sm ${viewer.is_pro ? "button-secondary" : "button-primary"}`} href={viewer.is_pro ? "/billing" : "/pricing"}>
            {viewer.is_pro ? t("Quản lý gói", "Manage plan") : t("Nâng cấp Pro", "Upgrade to Pro")}
          </Link>
        </div>
        <div className="storage-row">
          <span>{t("Dung lượng", "Storage")}</span>
          <span className="muted">{formatBytes(viewer.storage_used_bytes, locale)} / {formatBytes(viewer.storage_quota_bytes, locale)}</span>
        </div>
        <div className={`meter${usage >= 0.8 ? " is-warn" : ""}`}><span style={{ width: `${usage * 100}%` }} /></div>
      </section>

      <section id="reminders" className="card card-pad account-section" aria-labelledby="reminders-title">
        <div className="account-section-head">
          <span className="account-icon"><BellIcon size={19} /></span>
          <div>
            <h2 id="reminders-title" className="card-title">{t("Nhắc luyện tập", "Practice reminders")}</h2>
            <p className="muted">{t(`Email nhắc khi bạn chưa luyện tập trong ngày · giờ theo ${viewer.timezone}`, `An email when you haven't practised yet today · time in ${viewer.timezone}`)}</p>
          </div>
        </div>
        <div className="reminder-row">
          <label className="switch">
            <input type="checkbox" checked={reminderEnabled} onChange={(event) => {
              setReminderEnabled(event.target.checked);
              void saveReminder({ reminder_enabled: event.target.checked });
            }} />
            <span className="switch-track" aria-hidden="true" />
            <span>{t("Gửi email nhắc lúc", "Send a reminder at")}</span>
          </label>
          <select className="input hour-select" value={reminderHour} disabled={!reminderEnabled} aria-label={t("Giờ nhắc", "Reminder hour")} onChange={(event) => {
            const value = Number(event.target.value);
            setReminderHour(value);
            void saveReminder({ reminder_hour: value });
          }}>
            {Array.from({ length: 24 }, (_, value) => <option key={value} value={value}>{String(value).padStart(2, "0")}:00</option>)}
          </select>
        </div>
        <p className={`save-status${reminderState === "error" ? " is-error" : ""}`} role="status">{statusText(reminderState)}</p>
      </section>

      <section className="card card-pad account-section" aria-labelledby="language-title">
        <div className="account-section-head">
          <span className="account-icon"><GlobeIcon size={19} /></span>
          <div>
            <h2 id="language-title" className="card-title">{t("Ngôn ngữ giao diện", "Interface language")}</h2>
            <p className="muted">{t("Áp dụng cho giao diện và nhận xét AI. Ngôn ngữ kịch bản thuộc về từng lộ trình.", "Applies to the interface and AI feedback. Script language belongs to each plan.")}</p>
          </div>
        </div>
        <div className="segmented" role="group" aria-label={t("Ngôn ngữ giao diện", "Interface language")}>
          <button type="button" aria-pressed={locale === "vi"} onClick={() => setLocale("vi")}>Tiếng Việt</button>
          <button type="button" aria-pressed={locale === "en"} onClick={() => setLocale("en")}>English</button>
        </div>
      </section>

      <section className="card card-pad account-section" aria-labelledby="profile-title">
        <div className="account-section-head">
          <span className="account-icon"><UserIcon size={19} /></span>
          <div>
            <h2 id="profile-title" className="card-title">{t("Hồ sơ nói", "Speaking profile")}</h2>
            <p className="muted">{t("AI dùng hồ sơ này để viết các kịch bản chưa được tạo.", "AI uses this profile for scripts that haven't been written yet.")}</p>
          </div>
          {currentPersona && !draft && <button type="button" className="button button-sm button-secondary" onClick={() => { setDraft(toPersonaDraft(currentPersona)); setPersonaState("idle"); }}>{t("Chỉnh sửa", "Edit")}</button>}
        </div>
        {!currentPersona && <p className="muted">{t("Chưa có hồ sơ.", "No profile yet.")} <Link href="/onboarding">{t("Tạo ngay", "Create one")}</Link></p>}
        {currentPersona && !draft && (
          <dl className="profile-summary">
            {currentPersona.profession && <div><dt>{t("Nghề nghiệp", "Profession")}</dt><dd>{currentPersona.profession}</dd></div>}
            {currentPersona.audience && <div><dt>{t("Khán giả", "Audience")}</dt><dd>{currentPersona.audience}</dd></div>}
            {currentPersona.goals.length > 0 && <div><dt>{t("Mục tiêu", "Goals")}</dt><dd>{currentPersona.goals.join(" · ")}</dd></div>}
          </dl>
        )}
        {draft && (
          <>
            <PersonaFields draft={draft} onChange={setDraft} />
            <div className="row account-actions">
              <button type="button" className="button button-primary" disabled={personaState === "saving"} onClick={() => void savePersona()}>{t("Lưu hồ sơ", "Save profile")}</button>
              <button type="button" className="button button-quiet" onClick={() => setDraft(null)}>{t("Hủy", "Cancel")}</button>
            </div>
          </>
        )}
        <p className={`save-status${personaState === "error" ? " is-error" : ""}`} role="status">{statusText(personaState)}</p>
      </section>

      <section className="card card-pad account-section" aria-labelledby="plan-title">
        <div className="account-section-head">
          <span className="account-icon"><ScrollTextIcon size={19} /></span>
          <div>
            <h2 id="plan-title" className="card-title">{t("Lộ trình", "Plan")}</h2>
            <p className="muted">{plan
              ? t(`${languageName(plan.language, locale)} · bắt đầu ${plan.start_date} · đã xong ${plan.completed}/${plan.total} ngày`, `${languageName(plan.language, locale)} · started ${plan.start_date} · ${plan.completed}/${plan.total} days done`)
              : t("Bạn chưa có lộ trình đang hoạt động.", "You don't have an active plan.")}</p>
          </div>
          <Link className="button button-sm button-secondary" href={plan ? "/onboarding?new=1" : "/onboarding"}>{plan ? t("Lộ trình mới", "New plan") : t("Tạo lộ trình", "Create plan")}</Link>
        </div>
      </section>

      <button type="button" className="button button-secondary signout" onClick={() => void signOut()}><LogoutIcon />{t("Đăng xuất", "Sign out")}</button>
    </main>
  );
}
