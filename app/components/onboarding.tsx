"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PERSONA_EXPORT_PROMPT } from "@/lib/prompts";
import { useLocale } from "@/lib/i18n";
import { useConfirm } from "./confirm-dialog";

type Persona = {
  display_name: string; detected_language: string; profession: string; current_work: string;
  expertise: string[]; goals: string[]; audience: string; stories: string[]; opinions: string[];
  interests: string[]; communication_style: string; speaking_improvements: string[];
};
type PersonaDraft = Omit<Persona, "expertise" | "goals" | "stories" | "opinions" | "interests" | "speaking_improvements"> & {
  expertise: string; goals: string; stories: string; opinions: string; interests: string; speaking_improvements: string;
};

const languages = [
  ["vi", "Tiếng Việt", "Vietnamese"], ["en", "Tiếng Anh", "English"], ["ja", "Tiếng Nhật", "Japanese"],
  ["zh", "Tiếng Trung", "Chinese"], ["es", "Tiếng Tây Ban Nha", "Spanish"], ["fr", "Tiếng Pháp", "French"],
  ["de", "Tiếng Đức", "German"], ["ko", "Tiếng Hàn", "Korean"], ["pt", "Tiếng Bồ Đào Nha", "Portuguese"],
  ["ar", "Tiếng Ả Rập", "Arabic"], ["hi", "Tiếng Hindi", "Hindi"], ["id", "Tiếng Indonesia", "Indonesian"],
  ["th", "Tiếng Thái", "Thai"], ["it", "Tiếng Ý", "Italian"], ["ru", "Tiếng Nga", "Russian"],
  ["tr", "Tiếng Thổ Nhĩ Kỳ", "Turkish"], ["pl", "Tiếng Ba Lan", "Polish"], ["nl", "Tiếng Hà Lan", "Dutch"],
  ["sv", "Tiếng Thụy Điển", "Swedish"], ["ms", "Tiếng Mã Lai", "Malay"],
];

const fields: Array<{ key: keyof PersonaDraft; label: { vi: string; en: string }; multiline?: boolean }> = [
  { key: "display_name", label: { vi: "Họ tên", en: "Name" } },
  { key: "detected_language", label: { vi: "Ngôn ngữ phát hiện", en: "Detected language" } },
  { key: "profession", label: { vi: "Nghề nghiệp", en: "Profession" } },
  { key: "current_work", label: { vi: "Công việc hiện tại", en: "Current work" }, multiline: true },
  { key: "expertise", label: { vi: "Lĩnh vực chuyên môn (mỗi dòng một mục)", en: "Areas of expertise (one per line)" }, multiline: true },
  { key: "goals", label: { vi: "Mục tiêu (mỗi dòng một mục)", en: "Goals (one per line)" }, multiline: true },
  { key: "audience", label: { vi: "Đối tượng", en: "Audience" }, multiline: true },
  { key: "stories", label: { vi: "Câu chuyện (mỗi dòng một mục)", en: "Stories (one per line)" }, multiline: true },
  { key: "opinions", label: { vi: "Quan điểm (mỗi dòng một mục)", en: "Opinions (one per line)" }, multiline: true },
  { key: "interests", label: { vi: "Sở thích (mỗi dòng một mục)", en: "Interests (one per line)" }, multiline: true },
  { key: "communication_style", label: { vi: "Phong cách giao tiếp", en: "Communication style" }, multiline: true },
  { key: "speaking_improvements", label: { vi: "Điểm cần cải thiện khi nói (mỗi dòng một mục)", en: "Speaking improvements (one per line)" }, multiline: true },
];

function localizedError(error: string, vi: boolean) {
  const messages: Record<string, { vi: string; en: string }> = {
    ai_unavailable: { vi: "AI chưa được cấu hình. Hãy thử lại sau.", en: "AI is not configured yet. Try again later." },
    ai_unavailable_plan: { vi: "AI chưa được cấu hình. Persona đã được lưu; bạn có thể tạo lộ trình sau.", en: "AI is not configured. Your persona is saved; you can create the plan later." },
    ai_rate_limited: { vi: "Bạn đã đạt giới hạn 40 lượt AI hôm nay. Hãy thử lại ngày mai.", en: "You've reached today's 40 AI calls. Try again tomorrow." },
    invalid_persona_length: { vi: "Persona cần từ 200 đến 30.000 ký tự.", en: "Persona must be between 200 and 30,000 characters." },
    persona_normalize_error: { vi: "Không thể xử lý persona lúc này.", en: "Couldn't process the persona right now." },
    persona_save_error: { vi: "Không thể lưu persona.", en: "Couldn't save your persona." },
    plan_generate_error: { vi: "Không thể tạo lộ trình lúc này.", en: "Couldn't generate your plan right now." },
  };
  const message = messages[error] ?? messages.persona_normalize_error;
  return message[vi ? "vi" : "en"];
}

function toPersonaDraft(persona: Persona): PersonaDraft {
  const joinLines = (items: string[]) => items.map((item) => item.replace(/\s*\n\s*/g, " ")).join("\n");
  return {
    ...persona,
    expertise: joinLines(persona.expertise),
    goals: joinLines(persona.goals),
    stories: joinLines(persona.stories),
    opinions: joinLines(persona.opinions),
    interests: joinLines(persona.interests),
    speaking_improvements: joinLines(persona.speaking_improvements),
  };
}

function fromPersonaDraft(draft: PersonaDraft): Persona {
  const splitLines = (value: string) => value.split("\n").map((line) => line.trim()).filter(Boolean);
  return {
    ...draft,
    expertise: splitLines(draft.expertise),
    goals: splitLines(draft.goals),
    stories: splitLines(draft.stories),
    opinions: splitLines(draft.opinions),
    interests: splitLines(draft.interests),
    speaking_improvements: splitLines(draft.speaking_improvements),
  };
}

function updatePersona(persona: PersonaDraft, key: keyof PersonaDraft, value: string): PersonaDraft {
  return { ...persona, [key]: value };
}

export function Onboarding() {
  const router = useRouter();
  const confirm = useConfirm();
  const locale = useLocale();
  const vi = locale === "vi";
  const [step, setStep] = useState(1);
  const [rawText, setRawText] = useState("");
  const [persona, setPersona] = useState<PersonaDraft | null>(null);
  const [language, setLanguage] = useState("");
  const [timezone, setTimezone] = useState("");
  const [hasPlan, setHasPlan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Ho_Chi_Minh");
    let cancelled = false;
    async function resume() {
      const me = await fetch("/api/me");
      if (me.status === 401) { location.href = "/login"; return; }
      const [planResponse, personaResponse] = await Promise.all([fetch("/api/plan"), fetch("/api/persona")]);
      if (!planResponse.ok || !personaResponse.ok) return;
      const planResult = await planResponse.json() as { plan: unknown };
      const personaResult = await personaResponse.json() as { persona: Persona | null; raw_text: string };
      if (cancelled) return;
      const activePlan = Boolean(planResult.plan);
      setHasPlan(activePlan);
      if (!activePlan && personaResult.persona) {
        setRawText(personaResult.raw_text || "");
        setPersona(toPersonaDraft(personaResult.persona));
        setLanguage(personaResult.persona.detected_language || "vi");
        setStep(2);
      }
    }
    void resume().catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  async function normalize() {
    setBusy(true); setError("");
    const response = await fetch("/api/persona/normalize", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ raw_text: rawText }),
    });
    const result = await response.json() as { error?: string; persona: Persona };
    setBusy(false);
    if (!response.ok) {
      setError(result.error === "ai_unavailable" || result.error === "ai_rate_limited" || result.error === "invalid_persona_length"
        ? result.error
        : "persona_normalize_error");
      return;
    }
    setPersona(toPersonaDraft(result.persona));
    setLanguage(result.persona.detected_language || "vi");
    setStep(2);
  }

  async function saveAndGenerate() {
    if (hasPlan) {
      const shouldCreate = await confirm({
        title: vi ? "Tạo lộ trình mới?" : "Create a new plan?",
        message: vi
          ? "Tạo lộ trình mới sẽ lưu trữ lộ trình hiện tại. Tiếp tục?"
          : "Creating a new plan will archive your current plan. Continue?",
        confirmLabel: vi ? "Tạo lộ trình mới" : "Create new plan",
        cancelLabel: vi ? "Hủy" : "Cancel",
      });
      if (!shouldCreate) return;
    }
    if (!persona) return;
    const savedPersona = fromPersonaDraft(persona);
    setBusy(true); setError("");
    const saveResponse = await fetch("/api/persona", {
      method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ raw_text: rawText, persona: savedPersona }),
    });
    const saved = await saveResponse.json() as { error?: string };
    if (!saveResponse.ok) { setBusy(false); setError("persona_save_error"); return; }
    const response = await fetch("/api/plan", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ language: language.trim() || savedPersona.detected_language, timezone }),
    });
    const result = await response.json() as { error?: string };
    setBusy(false);
    if (!response.ok) {
      setError(result.error === "ai_unavailable"
        ? "ai_unavailable_plan"
        : result.error === "ai_rate_limited"
          ? "ai_rate_limited"
          : "plan_generate_error");
      return;
    }
    router.push("/dashboard");
  }

  return (
    <main className="content" style={{ maxWidth: 800 }}>
      <span className="eyebrow">{vi ? "THIẾT LẬP · 3 BƯỚC" : "SETUP · 3 STEPS"}</span>
      <h1 className="section-title" style={{ margin: "10px 0 25px" }}>{vi ? "Tạo lộ trình phù hợp với bạn" : "Build a plan that sounds like you"}</h1>
      <div className="steps">{[1, 2, 3].map((number) => <span key={number} className={`step-dot ${step >= number ? "active" : ""}`} />)}</div>
      {error && <p className="error" role="alert">{localizedError(error, vi)}</p>}
      {step === 1 && <section className="card" style={{ padding: "clamp(18px,4vw,32px)" }}>
        <h2 style={{ marginTop: 0 }}>{vi ? "Bước 1 · Tạo persona của bạn" : "Step 1 · Bring your story"}</h2>
        <p className="muted" style={{ lineHeight: 1.6 }}>{vi
          ? "Sao chép lời nhắc bên dưới vào một AI đã biết về bạn. Sau đó dán câu trả lời vào bước tiếp theo."
          : "Copy this prompt into an AI that knows you, then paste its response in the next step."}</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 9, margin: "18px 0" }}>
          <button className="button button-secondary" onClick={() => navigator.clipboard.writeText(PERSONA_EXPORT_PROMPT[vi ? "vi" : "en"])}>{vi ? "Sao chép lời nhắc" : "Copy prompt"}</button>
          <a className="button button-secondary" href="https://chatgpt.com" target="_blank" rel="noreferrer">ChatGPT ↗</a>
          <a className="button button-secondary" href="https://claude.ai" target="_blank" rel="noreferrer">Claude ↗</a>
          <a className="button button-secondary" href="https://gemini.google.com" target="_blank" rel="noreferrer">Gemini ↗</a>
        </div>
        <textarea className="input" readOnly rows={9} value={PERSONA_EXPORT_PROMPT[vi ? "vi" : "en"]} style={{ resize: "vertical", background: "#f8faf6", lineHeight: 1.6 }} />
        <div style={{ display: "flex", justifyContent: "end", marginTop: 18 }}>
          <button className="button button-primary" onClick={() => setStep(2)}>{vi ? "Tiếp theo" : "Next"}　→</button>
        </div>
      </section>}
      {step === 2 && <section className="card" style={{ padding: "clamp(18px,4vw,32px)" }}>
        <h2 style={{ marginTop: 0 }}>{vi ? "Bước 2 · Dán hồ sơ của bạn" : "Step 2 · Paste your profile"}</h2>
        {!persona ? <>
          <p className="muted">{vi ? "Dán nội dung persona mà AI đã tạo. Chúng tôi sẽ sắp xếp thành hồ sơ có thể chỉnh sửa." : "Paste the profile from your AI. We'll organize it into an editable persona."}</p>
          <textarea className="input" rows={11} value={rawText} onChange={(event) => setRawText(event.target.value)} placeholder={vi ? "Dán persona tại đây…" : "Paste your persona here…"} style={{ resize: "vertical", lineHeight: 1.6 }} />
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 18 }}>
            <button className="button button-secondary" onClick={() => setStep(1)}>{vi ? "← Quay lại" : "← Back"}</button>
            <button className="button button-primary" onClick={normalize} disabled={busy || rawText.length < 200}>{busy ? (vi ? "Đang chuẩn hóa…" : "Organizing…") : (vi ? "Chuẩn hóa persona" : "Organize persona")}</button>
          </div>
        </> : <>
          <p className="muted">{vi ? "Kiểm tra và chỉnh sửa thông tin trước khi tạo lộ trình." : "Review and edit your details before creating the plan."}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 14 }}>
            {fields.map(({ key, label, multiline }) => <label key={key} className="label">{label[vi ? "vi" : "en"]}
              {multiline
                ? <textarea className="input" rows={key === "stories" || key === "current_work" ? 3 : 2} value={persona[key]} onChange={(event) => setPersona(updatePersona(persona, key, event.target.value))} style={{ resize: "vertical", marginTop: 7 }} />
                : <input className="input" value={persona[key]} onChange={(event) => setPersona(updatePersona(persona, key, event.target.value))} style={{ marginTop: 7 }} />}
            </label>)}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 18 }}>
            <button className="button button-secondary" onClick={() => { setPersona(null); setStep(1); }}>{vi ? "← Thay persona" : "← Change persona"}</button>
            <button className="button button-primary" onClick={() => setStep(3)}>{vi ? "Tiếp theo" : "Next"}　→</button>
          </div>
        </>}
      </section>}
      {step === 3 && <section className="card" style={{ padding: "clamp(18px,4vw,32px)" }}>
        <h2 style={{ marginTop: 0 }}>{vi ? "Bước 3 · Chọn ngôn ngữ & múi giờ" : "Step 3 · Choose language & timezone"}</h2>
        <p className="muted">{vi ? "Mỗi ngày bạn sẽ nhận một kịch bản hoàn chỉnh để đọc nguyên văn trong 90 giây." : "Each day you'll get a complete script to read verbatim for 90 seconds."}</p>
        <label className="label" htmlFor="language">{vi ? "Ngôn ngữ của kịch bản" : "Script language"}</label>
        <select className="input" id="language" value={languages.some(([code]) => code === language) ? language : "other"} onChange={(event) => setLanguage(event.target.value === "other" ? "" : event.target.value)}>
          {languages.map(([code, nameVi, nameEn]) => <option key={code} value={code}>{vi ? nameVi : nameEn} ({code})</option>)}
          <option value="other">{vi ? "Khác — nhập mã BCP-47" : "Other — enter BCP-47 code"}</option>
        </select>
        {(!languages.some(([code]) => code === language) || language === "") && <input className="input" style={{ marginTop: 8 }} value={language} onChange={(event) => setLanguage(event.target.value)} placeholder={vi ? "Ví dụ: fr-CA" : "e.g. fr-CA"} aria-label={vi ? "Mã ngôn ngữ BCP-47" : "BCP-47 language code"} />}
        <label className="label" htmlFor="timezone" style={{ marginTop: 18 }}>{vi ? "Múi giờ của bạn" : "Your timezone"}</label>
        <input className="input" id="timezone" value={timezone} onChange={(event) => setTimezone(event.target.value)} placeholder="Asia/Ho_Chi_Minh" />
        {hasPlan && <p className="recorder-message" style={{ marginTop: 16 }}>{vi ? "Bạn đã có lộ trình đang hoạt động. Lộ trình mới sẽ lưu trữ lộ trình hiện tại." : "You already have an active plan. A new plan will archive the current one."}</p>}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 22 }}>
          <button className="button button-secondary" onClick={() => setStep(2)}>{vi ? "← Quay lại" : "← Back"}</button>
          <button className="button button-primary" disabled={busy || !language.trim()} onClick={saveAndGenerate}>{busy ? (vi ? "Đang tạo lộ trình…" : "Creating your plan…") : (vi ? "Tạo lộ trình 30 ngày" : "Create my 30-day plan")}</button>
        </div>
      </section>}
    </main>
  );
}
