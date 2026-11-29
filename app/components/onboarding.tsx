"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PERSONA_EXPORT_PROMPT } from "@/lib/prompts";
import {
  GUIDED_QUESTIONS, MAX_PERSONA_CHARS, MIN_PERSONA_CHARS, composeGuidedAnswers, fromPersonaDraft, toPersonaDraft,
  type Persona, type PersonaDraft,
} from "@/lib/persona";
import { WEEK_THEMES, type WeekTheme } from "@/lib/format";
import { useConfirm } from "./confirm-dialog";
import { useLocale, useT } from "./app-providers";
import { PersonaFields } from "./persona-fields";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, CopyIcon, SparkleIcon } from "./icons";

type Step = "about" | "review" | "setup" | "generating" | "done";
type CreatedPlan = { days: Array<{ day_number: number; title: string; week_theme: WeekTheme }> };

const LANGUAGES: Array<[string, string, string]> = [
  ["vi", "Tiếng Việt", "Vietnamese"], ["en", "Tiếng Anh", "English"], ["ja", "Tiếng Nhật", "Japanese"],
  ["zh", "Tiếng Trung", "Chinese"], ["ko", "Tiếng Hàn", "Korean"], ["es", "Tiếng Tây Ban Nha", "Spanish"],
  ["fr", "Tiếng Pháp", "French"], ["de", "Tiếng Đức", "German"], ["pt", "Tiếng Bồ Đào Nha", "Portuguese"],
  ["it", "Tiếng Ý", "Italian"], ["id", "Tiếng Indonesia", "Indonesian"], ["ms", "Tiếng Mã Lai", "Malay"],
  ["th", "Tiếng Thái", "Thai"], ["hi", "Tiếng Hindi", "Hindi"], ["ar", "Tiếng Ả Rập", "Arabic"],
  ["ru", "Tiếng Nga", "Russian"], ["tr", "Tiếng Thổ Nhĩ Kỳ", "Turkish"], ["pl", "Tiếng Ba Lan", "Polish"],
  ["nl", "Tiếng Hà Lan", "Dutch"], ["sv", "Tiếng Thụy Điển", "Swedish"],
];
const COMMON_ZONES = ["Asia/Ho_Chi_Minh", "Asia/Bangkok", "Asia/Singapore", "Asia/Tokyo", "Asia/Seoul", "Australia/Sydney", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles"];

function errorText(code: string, t: (vi: string, en: string) => string) {
  const map: Record<string, [string, string]> = {
    too_short: [`Hãy viết thêm một chút (tối thiểu ${MIN_PERSONA_CHARS} ký tự) để AI có đủ chất liệu viết kịch bản cho bạn.`, `Please add a bit more (at least ${MIN_PERSONA_CHARS} characters) so AI has enough material for your scripts.`],
    ai_unavailable: ["AI đang tạm thời không khả dụng. Thông tin của bạn vẫn còn đây — hãy thử lại sau ít phút.", "AI is temporarily unavailable. Your answers are kept — try again in a few minutes."],
    ai_rate_limited: ["Bạn đã dùng hết lượt AI hôm nay. Hãy quay lại vào ngày mai.", "You've used today's AI allowance. Please come back tomorrow."],
    invalid_persona_length: [`Nội dung cần từ ${MIN_PERSONA_CHARS} đến ${MAX_PERSONA_CHARS.toLocaleString("vi-VN")} ký tự.`, `The text must be ${MIN_PERSONA_CHARS}–${MAX_PERSONA_CHARS.toLocaleString("en-US")} characters.`],
    persona_save_error: ["Không lưu được hồ sơ. Hãy thử lại.", "Couldn't save your profile. Please retry."],
    plan_generate_error: ["Chưa tạo được lộ trình. Hồ sơ đã được lưu — bấm Tạo lại để thử lần nữa.", "The plan couldn't be created. Your profile is saved — press create again to retry."],
    network: ["Mất kết nối. Kiểm tra mạng rồi thử lại.", "Connection lost. Check your network and retry."],
  };
  const pair = map[code] ?? ["Không xử lý được lúc này. Hãy thử lại.", "Something went wrong. Please retry."];
  return t(pair[0], pair[1]);
}

async function postJson<T>(url: string, body: unknown, method = "POST"): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const response = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({})) as T & { error?: string };
  return { ok: response.ok, data };
}

export function Onboarding({
  hasPlan,
  initialPersona,
  initialRawText,
  reminderHour,
  reminderEnabled,
}: {
  hasPlan: boolean;
  initialPersona: Persona | null;
  initialRawText: string;
  reminderHour: number;
  reminderEnabled: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const confirm = useConfirm();
  const [step, setStep] = useState<Step>(initialPersona ? "review" : "about");
  const [source, setSource] = useState<"guided" | "paste">("guided");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [pasted, setPasted] = useState(initialRawText);
  const [rawText, setRawText] = useState(initialRawText);
  const [draft, setDraft] = useState<PersonaDraft | null>(initialPersona ? toPersonaDraft(initialPersona) : null);
  const [language, setLanguage] = useState(initialPersona?.detected_language || locale);
  const [timezone, setTimezone] = useState("Asia/Ho_Chi_Minh");
  const [zones, setZones] = useState<string[]>(COMMON_ZONES);
  const [hour, setHour] = useState(reminderHour);
  const [remind, setRemind] = useState(reminderEnabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [created, setCreated] = useState<CreatedPlan | null>(null);

  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected) setTimezone(detected);
    try {
      const all = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
      setZones([...new Set([detected, ...COMMON_ZONES, ...all].filter(Boolean))]);
    } catch { /* keep the common list */ }
  }, []);

  useEffect(() => {
    if (step !== "generating") return;
    setElapsed(0);
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [step]);

  const guidedText = useMemo(() => composeGuidedAnswers(answers, locale), [answers, locale]);
  const guidedReady = GUIDED_QUESTIONS.filter((question) => question.required).every((question) => answers[question.key]?.trim());
  const sourceText = source === "guided" ? guidedText : pasted;
  const stepIndex = step === "about" ? 0 : step === "review" ? 1 : 2;

  async function organize() {
    if (sourceText.trim().length < MIN_PERSONA_CHARS) { setError("too_short"); return; }
    setBusy(true);
    setError("");
    try {
      const { ok, data } = await postJson<{ persona: Persona }>("/api/persona/normalize", { raw_text: sourceText });
      if (!ok) { setError(data.error ?? "persona_normalize_error"); return; }
      setRawText(sourceText);
      setDraft(toPersonaDraft(data.persona));
      if (data.persona.detected_language) setLanguage(data.persona.detected_language);
      setStep("review");
      window.scrollTo({ top: 0 });
    } catch {
      setError("network");
    } finally {
      setBusy(false);
    }
  }

  async function createPlan() {
    if (!draft) return;
    if (hasPlan) {
      const proceed = await confirm({
        title: t("Tạo lộ trình mới?", "Create a new plan?"),
        message: t("Lộ trình hiện tại sẽ được lưu trữ; các bản ghi cũ vẫn nằm trong Thư viện.", "Your current plan will be archived; older takes stay in the Library."),
        confirmLabel: t("Tạo lộ trình mới", "Create new plan"),
        cancelLabel: t("Hủy", "Cancel"),
      });
      if (!proceed) return;
    }
    setBusy(true);
    setError("");
    setStep("generating");
    try {
      const saved = await postJson("/api/persona", { raw_text: rawText, persona: fromPersonaDraft(draft) }, "PUT");
      if (!saved.ok) { setError("persona_save_error"); setStep("setup"); return; }
      void postJson("/api/preferences", { reminder_enabled: remind, reminder_hour: hour }).catch(() => undefined);
      const plan = await postJson<CreatedPlan>("/api/plan", { language: language.trim(), timezone });
      if (!plan.ok) {
        setError(plan.data.error === "ai_unavailable" || plan.data.error === "ai_rate_limited" ? plan.data.error : "plan_generate_error");
        setStep("setup");
        return;
      }
      setCreated(plan.data);
      setStep("done");
      void fetch("/api/plan/days/1/script?prefetch=1", { method: "POST", keepalive: true }).catch(() => undefined);
    } catch {
      setError("network");
      setStep("setup");
    } finally {
      setBusy(false);
    }
  }

  if (step === "generating") {
    const tips = [
      t("AI đang đọc hồ sơ để tìm câu chuyện, quan điểm và khán giả của bạn…", "AI is reading your profile for stories, opinions and audience…"),
      t("Đang chia 30 ngày thành 4 tuần: giới thiệu, kể chuyện, quan điểm, thuyết phục…", "Splitting 30 days into 4 weeks: intro, story, opinion, persuasion…"),
      t("Đang đặt mục tiêu kỹ năng riêng cho từng ngày…", "Setting a speaking skill for each day…"),
    ];
    return (
      <main className="content content-narrow onboarding">
        <section className="card card-pad generating" role="status" aria-live="polite">
          <span className="generating-orb"><SparkleIcon size={28} /></span>
          <h1>{t("Đang tạo lộ trình 30 ngày của bạn", "Creating your 30-day plan")}</h1>
          <p className="muted">{tips[Math.min(tips.length - 1, Math.floor(elapsed / 15))]}</p>
          <div className="meter"><span style={{ width: `${Math.min(92, elapsed / 60 * 100)}%` }} /></div>
          <p className="hint">{t(`Thường mất 30–60 giây · đã ${elapsed} giây. Đừng đóng trang này.`, `Usually 30–60 seconds · ${elapsed}s so far. Keep this page open.`)}</p>
        </section>
      </main>
    );
  }

  if (step === "done" && created) {
    const firstDays = created.days.slice(0, 3);
    return (
      <main className="content content-narrow onboarding">
        <section className="card card-pad plan-ready">
          <span className="plan-ready-icon"><CheckIcon size={26} /></span>
          <span className="eyebrow">{t("Lộ trình đã sẵn sàng", "Your plan is ready")}</span>
          <h1>{t("30 ngày, 4 chặng, viết riêng cho bạn.", "30 days, 4 stages, written for you.")}</h1>
          <div className="plan-ready-weeks">
            {(Object.keys(WEEK_THEMES) as WeekTheme[]).map((theme) => (
              <span key={theme} className="chip">{t(`Tuần ${WEEK_THEMES[theme].week} · ${WEEK_THEMES[theme].vi}`, `Week ${WEEK_THEMES[theme].week} · ${WEEK_THEMES[theme].en}`)}</span>
            ))}
          </div>
          <ol className="plan-ready-days">
            {firstDays.map((day) => <li key={day.day_number}><b>{t(`Ngày ${day.day_number}`, `Day ${day.day_number}`)}</b>{day.title}</li>)}
          </ol>
          <div className="row">
            <button type="button" className="button button-primary button-lg" onClick={() => router.push("/day/1")}>{t("Bắt đầu Ngày 1", "Start day 1")}<ArrowRightIcon /></button>
            <Link className="button button-quiet" href="/dashboard">{t("Xem toàn bộ lộ trình", "See the whole plan")}</Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="content content-narrow onboarding">
      <header className="onboarding-head">
        <span className="eyebrow">{t("Thiết lập · 3 bước, khoảng 3 phút", "Setup · 3 steps, about 3 minutes")}</span>
        <h1 className="section-title">{t("Tạo lộ trình nói bằng chính câu chuyện của bạn", "Build a plan from your own story")}</h1>
        <ol className="stepper">
          {[t("Về bạn", "About you"), t("Hồ sơ", "Profile"), t("Lộ trình", "Plan")].map((label, index) => (
            <li key={label} className={index < stepIndex ? "is-done" : index === stepIndex ? "is-current" : ""}>
              <span>{index < stepIndex ? <CheckIcon size={14} /> : index + 1}</span>{label}
            </li>
          ))}
        </ol>
      </header>

      {error && <p className="error" role="alert">{errorText(error, t)}</p>}

      {step === "about" && (
        <section className="card card-pad onboarding-card">
          <div className="segmented source-switch" role="tablist" aria-label={t("Cách giới thiệu", "How to introduce yourself")}>
            <button type="button" role="tab" aria-selected={source === "guided"} onClick={() => setSource("guided")}>{t("Trả lời nhanh", "Answer a few questions")}</button>
            <button type="button" role="tab" aria-selected={source === "paste"} onClick={() => setSource("paste")}>{t("Dán từ AI của bạn", "Paste from your AI")}</button>
          </div>

          {source === "guided" ? (
            <div className="guided">
              <p className="muted">{t("Trả lời ngắn gọn, cụ thể. AI chỉ dùng thông tin bạn cung cấp — không bịa thêm.", "Keep answers short and specific. AI only uses what you share — it won't invent facts.")}</p>
              {GUIDED_QUESTIONS.map((question) => (
                <label key={question.key} className="field">
                  <span className="label">{t(question.vi, question.en)}{question.required && <span className="required" aria-hidden="true"> *</span>}</span>
                  {question.rows > 1
                    ? <textarea className="input" rows={question.rows} placeholder={t(question.viHint, question.enHint)} value={answers[question.key] ?? ""} onChange={(event) => setAnswers({ ...answers, [question.key]: event.target.value })} />
                    : <input className="input" placeholder={t(question.viHint, question.enHint)} value={answers[question.key] ?? ""} onChange={(event) => setAnswers({ ...answers, [question.key]: event.target.value })} />}
                </label>
              ))}
            </div>
          ) : (
            <div className="paste">
              <ol className="paste-steps">
                <li>{t("Sao chép lời nhắc bên dưới.", "Copy the prompt below.")}</li>
                <li>{t("Dán vào một AI đã trò chuyện nhiều với bạn (ChatGPT, Claude, Gemini…).", "Paste it into an AI that knows you (ChatGPT, Claude, Gemini…).")}</li>
                <li>{t("Dán câu trả lời của AI vào ô thứ hai.", "Paste the AI's answer into the second box.")}</li>
              </ol>
              <div className="prompt-box">
                <textarea className="input" readOnly rows={6} value={PERSONA_EXPORT_PROMPT[locale]} aria-label={t("Lời nhắc", "Prompt")} />
                <div className="row">
                  <button type="button" className="button button-secondary button-sm" onClick={async () => {
                    try { await navigator.clipboard.writeText(PERSONA_EXPORT_PROMPT[locale]); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
                  }}>{copied ? <CheckIcon size={15} /> : <CopyIcon />}{copied ? t("Đã sao chép", "Copied") : t("Sao chép lời nhắc", "Copy prompt")}</button>
                  <a className="button button-quiet button-sm" href="https://chatgpt.com" target="_blank" rel="noreferrer">ChatGPT ↗</a>
                  <a className="button button-quiet button-sm" href="https://claude.ai" target="_blank" rel="noreferrer">Claude ↗</a>
                  <a className="button button-quiet button-sm" href="https://gemini.google.com" target="_blank" rel="noreferrer">Gemini ↗</a>
                </div>
              </div>
              <label className="field">
                <span className="label">{t("Câu trả lời của AI", "The AI's answer")}</span>
                <textarea className="input" rows={10} value={pasted} onChange={(event) => setPasted(event.target.value)} placeholder={t("Dán hồ sơ tại đây…", "Paste your profile here…")} />
              </label>
            </div>
          )}

          <footer className="onboarding-actions">
            <span className={`char-count${sourceText.trim().length >= MIN_PERSONA_CHARS ? " is-ok" : ""}`}>
              {sourceText.trim().length >= MIN_PERSONA_CHARS ? <CheckIcon size={14} /> : null}
              {t(`${sourceText.trim().length}/${MIN_PERSONA_CHARS} ký tự tối thiểu`, `${sourceText.trim().length}/${MIN_PERSONA_CHARS} characters minimum`)}
            </span>
            <button type="button" className="button button-primary" disabled={busy || (source === "guided" ? !guidedReady : !pasted.trim())} onClick={() => void organize()}>
              {busy ? <><span className="spinner" />{t("AI đang sắp xếp hồ sơ…", "Organising your profile…")}</> : <>{t("Tạo hồ sơ", "Build my profile")}<ArrowRightIcon /></>}
            </button>
          </footer>
        </section>
      )}

      {step === "review" && draft && (
        <section className="card card-pad onboarding-card">
          <h2 className="card-title">{t("Kiểm tra hồ sơ của bạn", "Review your profile")}</h2>
          <p className="muted">{t("AI dùng hồ sơ này để viết 30 kịch bản. Sửa chỗ chưa đúng, thêm chi tiết thật nếu muốn — càng cụ thể, kịch bản càng giống bạn.", "AI writes your 30 scripts from this profile. Fix anything that's off and add real details — the more specific, the more it sounds like you.")}</p>
          <PersonaFields draft={draft} onChange={setDraft} />
          <footer className="onboarding-actions">
            <button type="button" className="button button-quiet" onClick={() => { setDraft(null); setStep("about"); }}><ArrowLeftIcon size={16} />{t("Làm lại từ đầu", "Start over")}</button>
            <button type="button" className="button button-primary" disabled={!draft.display_name?.trim() && !draft.profession?.trim()} onClick={() => { setStep("setup"); window.scrollTo({ top: 0 }); }}>{t("Tiếp tục", "Continue")}<ArrowRightIcon /></button>
          </footer>
        </section>
      )}

      {step === "setup" && draft && (
        <section className="card card-pad onboarding-card">
          <h2 className="card-title">{t("Ngôn ngữ và giờ luyện tập", "Language and practice time")}</h2>
          <label className="field">
            <span className="label">{t("Ngôn ngữ của kịch bản", "Script language")}</span>
            <select className="input" value={LANGUAGES.some(([code]) => code === language) ? language : "other"} onChange={(event) => setLanguage(event.target.value === "other" ? "" : event.target.value)}>
              {LANGUAGES.map(([code, nameVi, nameEn]) => <option key={code} value={code}>{t(nameVi, nameEn)}</option>)}
              <option value="other">{t("Ngôn ngữ khác…", "Another language…")}</option>
            </select>
            {!LANGUAGES.some(([code]) => code === language) && (
              <input className="input" style={{ marginTop: 8 }} value={language} onChange={(event) => setLanguage(event.target.value)} placeholder={t("Mã ngôn ngữ, ví dụ: fr-CA", "Language code, e.g. fr-CA")} aria-label={t("Mã ngôn ngữ", "Language code")} />
            )}
            <p className="hint">{t("Bạn sẽ đọc nguyên văn kịch bản bằng ngôn ngữ này, khoảng 90 giây mỗi ngày.", "You'll read each script verbatim in this language, about 90 seconds a day.")}</p>
          </label>
          <label className="field">
            <span className="label">{t("Múi giờ", "Time zone")}</span>
            <select className="input" value={timezone} onChange={(event) => setTimezone(event.target.value)}>
              {zones.map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}
            </select>
            <p className="hint">{t("Mỗi bài mới mở lúc 00:00 theo múi giờ này.", "Each new lesson unlocks at midnight in this time zone.")}</p>
          </label>
          <div className="field reminder-row">
            <label className="switch">
              <input type="checkbox" checked={remind} onChange={(event) => setRemind(event.target.checked)} />
              <span className="switch-track" aria-hidden="true" />
              <span>{t("Nhắc tôi luyện tập qua email lúc", "Email me a practice reminder at")}</span>
            </label>
            <select className="input hour-select" value={hour} disabled={!remind} onChange={(event) => setHour(Number(event.target.value))} aria-label={t("Giờ nhắc", "Reminder hour")}>
              {Array.from({ length: 24 }, (_, value) => <option key={value} value={value}>{String(value).padStart(2, "0")}:00</option>)}
            </select>
          </div>
          {hasPlan && <p className="notice">{t("Bạn đang có một lộ trình. Lộ trình mới sẽ thay thế nó; bản ghi cũ vẫn ở trong Thư viện.", "You already have a plan. The new one replaces it; older takes stay in the Library.")}</p>}
          <footer className="onboarding-actions">
            <button type="button" className="button button-quiet" onClick={() => setStep("review")}><ArrowLeftIcon size={16} />{t("Quay lại", "Back")}</button>
            <button type="button" className="button button-primary button-lg" disabled={busy || !language.trim()} onClick={() => void createPlan()}>
              <SparkleIcon size={17} />{t("Tạo lộ trình 30 ngày", "Create my 30-day plan")}
            </button>
          </footer>
        </section>
      )}
    </main>
  );
}
