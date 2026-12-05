import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({
  APP_ENV: "development",
  DEV_NOW: "2026-11-29T18:48:00+07:00",
  SEPAY_WEBHOOK_SECRET: "secret",
  VIETQR_BANK_ID: "970436",
  VIETQR_ACCOUNT_NUMBER: "0000000000",
  VIETQR_ACCOUNT_NAME: "DEV",
} as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect ${path}`); } }));

import { SqliteD1 } from "./testing/sqlite-d1";
import { getUserFromRequest, type AppUser } from "./server";
import {
  listJourneys, loadComplete, loadDay, loadJourney, loadMe, loadPro, loadProgress, loadShareCard, loadSpeakerProfile, loadTake,
  loadTakes, loadToday,
} from "./journeys";
import { profileKeys } from "./persona-update";
import { formatBytes, formatCountdown, formatDateTime, formatDuration, formatLongDate, formatShortDate, withLabel } from "./format";
import { PRO_QUOTA_BYTES } from "./billing/plans";

let db: SqliteD1;
const users: Record<string, AppUser> = {};

async function signIn(token: string): Promise<AppUser> {
  const user = await getUserFromRequest(new Request("http://localhost/", { headers: { cookie: `s30_session=${token}` } }));
  if (!user) throw new Error(`no session ${token}`);
  return user;
}

beforeAll(async () => {
  db = new SqliteD1().migrate({ seed: true });
  workerEnv.DB = db.binding();
  for (const name of ["dan", "dan-after", "done", "free", "empty", "fresh", "profile"]) users[name] = await signIn(`dev-session-${name}`);
});

const journeyId = (account: string, key = "explain") => `dev-${account}-${key}`;
const takeId = (account: string, day: number, take: number) => `${journeyId(account)}-d${String(day).padStart(2, "0")}-t${take}`;

describe("Today", () => {
  it("lists both of Dan's journeys waiting at the design's moment", async () => {
    const today = await loadToday(users.dan);
    expect(today.name).toBe("Dan");
    expect(today.is_pro).toBe(true);
    expect(today.can_start_journey).toBe(true);
    expect(today.reminder).toEqual({ enabled: true, hour: 20 });
    expect(today.journeys).toEqual([
      { id: journeyId("dan"), name: "Explain code on camera", days: 30, takes: 12, state: "waiting", day_number: 9, day_title: "The demo that broke in front of 40 developers" },
      { id: journeyId("dan", "pitch"), name: "Pitch my side project", days: 60, takes: 3, state: "waiting", day_number: 4, day_title: "The problem, in one sentence" },
    ]);
    const lines = today.journeys.map((journey) => (journey.state === "waiting" ? `Day ${journey.day_number} of ${journey.days}` : ""));
    expect(lines).toEqual(["Day 9 of 30", "Day 4 of 60"]);
  });

  it("shows a journey recorded today as done, with the countdown to the next day", async () => {
    const [first, second] = (await loadToday(users["dan-after"])).journeys;
    expect(first).toMatchObject({ state: "done", day_number: 9, next_day_number: 10, take_id: takeId("dan-after", 9, 1) });
    expect(first.state === "done" && formatCountdown(first.opens_in_ms)).toBe("5 h 12 min");
    expect(second).toMatchObject({ state: "waiting", day_number: 4 });
  });

  it("is empty without a running journey and blocks a second journey on Free", async () => {
    expect((await loadToday(users.empty)).journeys).toEqual([]);
    expect((await loadToday(users.done)).journeys).toEqual([]);
    const free = await loadToday(users.free);
    expect(free.is_pro).toBe(false);
    expect(free.can_start_journey).toBe(false);
    expect(free.journeys).toMatchObject([{ state: "waiting", day_number: 9 }]);
    expect((await loadToday(users.fresh)).journeys).toMatchObject([{ state: "waiting", day_number: 1, day_title: "Who I am and why I'm here" }]);
  });
});

describe("Journeys and a journey's plan", () => {
  it("lists journeys with the days recorded", async () => {
    const list = await listJourneys(users.dan);
    expect(list.journeys.map(({ name, recorded_days, days, takes, status }) => ({ name, recorded_days, days, takes, status }))).toEqual([
      { name: "Explain code on camera", recorded_days: 8, days: 30, takes: 12, status: "active" },
      { name: "Pitch my side project", recorded_days: 3, days: 60, takes: 3, status: "active" },
    ]);
    expect((await listJourneys(users.done)).journeys).toMatchObject([{ status: "finished", recorded_days: 30 }]);
    expect((await listJourneys(users.empty)).journeys).toEqual([]);
  });

  it("shows the weeks and days of the Journey artboard", async () => {
    const view = await loadJourney(users.dan, journeyId("dan"));
    expect(view).not.toBeNull();
    expect(view!.recorded_days).toBe(8);
    expect([view!.takes, view!.minutes]).toEqual([12, 17]);
    expect(view!.current_week).toBe(2);
    expect(view!.weeks.map((week) => [`Week ${week.week_number}: ${week.title}`, `${week.recorded}/${week.days.length}`])).toEqual([
      ["Week 1: Introduce yourself", "7/7"],
      ["Week 2: Tell a story", "1/7"],
      ["Week 3: Take a stand", "0/7"],
      ["Week 4: Persuade and look back", "0/9"],
    ]);
    const weekTwo = view!.weeks[1].days;
    expect(weekTwo[0]).toEqual({ day_number: 8, title: "The video I deleted after ten views", state: "done", takes: 2, length_ms: 91_000 });
    expect(formatDuration(weekTwo[0].length_ms)).toBe("01:31");
    expect(weekTwo.map((day) => day.state)).toEqual(["done", "today", "midnight", "locked", "locked", "locked", "locked"]);
    expect(weekTwo.map((day) => day.title).slice(1)).toEqual([
      "The demo that broke in front of 40 developers", "The first time I said no to a client", "The code I deleted after three months",
      "The mentor who taught me to explain", "The night before my first launch", "A message from a stranger",
    ]);
  });

  it("loads nothing for another person's journey", async () => {
    expect(await loadJourney(users.free, journeyId("dan"))).toBeNull();
    expect(await loadProgress(users.free, journeyId("dan"))).toBeNull();
    expect(await loadTakes(users.empty, journeyId("dan"))).toBeNull();
    expect(await loadDay(users.done, journeyId("dan"), 8)).toBeNull();
    expect(await loadTake(users.dan, journeyId("dan-after"), takeId("dan-after", 9, 1))).toBeNull();
    expect(await loadTake(users.dan, journeyId("dan"), takeId("dan-after", 9, 1))).toBeNull();
    expect(await loadComplete(users.dan, journeyId("done"))).toBeNull();
  });
});

describe("Progress", () => {
  it("plots each recorded day's latest take, through day 8 for Dan", async () => {
    const view = (await loadProgress(users.dan, journeyId("dan")))!;
    const values = (chart: { points: Array<{ day_number: number; value: number }> }) => chart.points.map((point) => point.value);
    expect([view.takes, view.minutes]).toEqual([12, 17]);
    expect(values(view.confidence)).toEqual([2, 2, 3, 3, 3, 4, 3, 4]);
    expect(values(view.length)).toEqual([112, 104, 99, 98, 95, 90, 92, 91]);
    expect(values(view.fillers)).toEqual([4.8, 4.1, 4.4, 3.6, 3.2, 3.5, 2.9, 2.0]);
    expect(values(view.pace)).toEqual([121, 130, 137, 138, 143, 149, 147, 152]);
    expect(values(view.long_pauses)).toEqual([5, 4, 4, 3, 2, 3, 2, 1]);
    expect(values(view.on_script)).toEqual([88, 90, 91, 93, 92, 95, 95, 96]);
    expect([view.confidence.latest, formatDuration(view.length.latest! * 1000), view.fillers.latest, view.pace.latest, view.long_pauses.latest, view.on_script.latest])
      .toEqual([4, "01:31", 2.0, 152, 1, 96]);
    expect(view.length.target).toBe(90);
    expect(view.pace.target).toBe(140);
    expect(view.confidence.points.map((point) => point.day_number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(view.ai_first_take_only).toBe(false);
  });

  it("measures only day 1 on Free", async () => {
    const view = (await loadProgress(users.free, journeyId("free")))!;
    expect(view.ai_first_take_only).toBe(true);
    expect(view.fillers.points).toEqual([{ day_number: 1, value: 4.8 }]);
    expect(view.pace.points).toEqual([{ day_number: 1, value: 121 }]);
    expect(view.length.points).toHaveLength(8);
    expect(view.confidence.points.map((point) => point.day_number)).toEqual([1, 3, 4, 5, 6, 7, 8]);
  });
});

describe("Takes", () => {
  it("groups every take by week, newest first", async () => {
    const view = (await loadTakes(users.dan, journeyId("dan")))!;
    const rows = view.weeks.map((week) => [
      `Week ${week.week_number}: ${week.title}`,
      week.takes.map((take) => `Day ${take.day_number} ${formatDuration(take.duration_ms)} Take ${take.take_number}, ${formatShortDate(take.recorded_at, view.timezone)}`),
    ]);
    expect(rows).toEqual([
      ["Week 2: Tell a story", ["Day 8 01:31 Take 2, Nov 28", "Day 8 01:38 Take 1, Nov 28"]],
      ["Week 1: Introduce yourself", [
        "Day 7 01:32 Take 1, Nov 27", "Day 6 01:30 Take 1, Nov 26", "Day 5 01:35 Take 2, Nov 25", "Day 5 00:52 Take 1, Nov 25",
        "Day 4 01:38 Take 1, Nov 24", "Day 3 01:39 Take 2, Nov 23", "Day 3 00:41 Take 1, Nov 23", "Day 2 01:44 Take 1, Nov 22",
        "Day 1 01:52 Take 2, Nov 21", "Day 1 00:48 Take 1, Nov 21",
      ]],
    ]);
    expect(view.weeks[1].takes.at(-1)!.day_title).toBe("Who I am and why I’m here");
  });

  it("has no takes on a journey started today and offers its first day", async () => {
    expect(await loadTakes(users.fresh, journeyId("fresh"))).toMatchObject({ weeks: [], open_day: 1 });
  });
});

describe("A day", () => {
  it("prepares day 9 with its skill, yesterday's coach note and the script", async () => {
    const view = (await loadDay(users.dan, journeyId("dan"), 9))!;
    expect(view.day.title).toBe("The demo that broke in front of 40 developers");
    expect(withLabel("Today's skill", view.day.skill)).toBe("Today's skill: build the tension in the first 15 seconds.");
    expect(withLabel("Coach", view.coach_note!)).toBe("Coach: hold a full beat after your opening line.");
    expect([view.day.script_units, view.day.script_unit, view.journey.take_seconds]).toEqual([210, "word", 90]);
    expect(view.day.script!.split("\n\n")[0]).toBe("Two years ago I stood in front of forty developers, hit run on my demo, and the screen went white.");
    expect(view.day.state).toBe("today");
    expect(view.takes).toEqual([]);
  });

  it("details day 8's two takes with chips and the coach's note", async () => {
    const view = (await loadDay(users.dan, journeyId("dan"), 8))!;
    const [second, first] = view.takes;
    expect([second.take_number, formatDuration(second.duration_ms), formatDateTime(second.recorded_at, view.timezone)]).toEqual([2, "01:31", "Nov 28, 8:14 PM"]);
    expect(second.chips).toEqual({ rate: 152, rate_unit: "wpm", fillers: 3, on_script: 96 });
    expect(second.coach_note).toBe("Hold a full beat after your opening line.");
    expect([first.take_number, formatDuration(first.duration_ms), formatDateTime(first.recorded_at, view.timezone), first.chips]).toEqual([1, "01:38", "Nov 28, 8:06 PM", null]);
    expect(view.day.script!.startsWith("Have you ever deleted something you were proud of the night before?")).toBe(true);
    expect(await loadDay(users.dan, journeyId("dan"), 31)).toBeNull();
  });

  it("counts down to a day that opens at midnight", async () => {
    const view = (await loadDay(users.dan, journeyId("dan"), 10))!;
    expect(view.day.state).toBe("midnight");
    expect(formatCountdown(view.opens_in_ms!)).toBe("5 h 12 min");
  });

  it("lets Pro record a day that has not opened, and Free only the open day and the recorded ones", async () => {
    const pro = (await loadDay(users.dan, journeyId("dan"), 12))!;
    expect([pro.day.availability, pro.day.recordable]).toEqual(["locked", true]);
    const free = (await loadDay(users.free, journeyId("free"), 12))!;
    expect([free.day.availability, free.day.recordable]).toEqual(["locked", false]);
    expect((await loadDay(users.free, journeyId("free"), 9))!.day.recordable).toBe(true);
    expect((await loadDay(users.free, journeyId("free"), 8))!.day.recordable).toBe(true);
  });

  it("names the day to record today, and none once a new day was recorded today", async () => {
    expect((await loadDay(users.dan, journeyId("dan"), 12))!.open_day_number).toBe(9);
    expect((await loadDay(users.free, journeyId("free"), 12))!.open_day_number).toBe(9);
    expect((await loadDay(users["dan-after"], journeyId("dan-after"), 10))!.open_day_number).toBeNull();
  });
});

describe("A take", () => {
  it("shows the AI result of day 9, take 1", async () => {
    const view = (await loadTake(users["dan-after"], journeyId("dan-after"), takeId("dan-after", 9, 1)))!;
    expect(`Day ${view.day.day_number}, take ${view.take.take_number}`).toBe("Day 9, take 1");
    expect(view.mode).toBe("feedback");
    const feedback = view.feedback;
    if (feedback.status !== "ready") throw new Error("expected the AI result");
    expect(feedback.coach!.summary).toBe("You tell the story in pictures and hold the pace in the second half.");
    expect(withLabel("Tomorrow", feedback.coach!.tip)).toBe("Tomorrow: take a breath before every number instead of saying “um”.");
    expect(feedback.marks.map((mark) => `${formatDuration(mark.start_ms)} ${mark.label} ${(mark.start_ms / feedback.duration_ms * 100).toFixed(1)}%`)).toEqual([
      "00:03 “um” before “forty” 3.4%",
      "00:16 “uh” before “eight months” 18.2%",
      "00:38 2.1 s pause after “the ceiling fan” 43.2%",
      "00:52 “um” mid-sentence 59.1%",
      "01:05 “uh” before “twelve” 73.9%",
    ]);
    expect(feedback.stats).toEqual({
      rate: 150, rate_unit: "wpm", target_rate: 140, pace: { kind: "on_target", percent: 7 },
      fillers: 4, fillers_per_minute: 2.7, long_pauses: 1, longest_pause_ms: 2100, on_script: 94,
    });
    expect(feedback.coach!.improvements.map((item) => item.title)).toEqual(["“Um” before numbers", "A 2.1 s pause mid-paragraph", "The closing line was skipped"]);
    expect(feedback.transcript.filter((piece) => piece.kind !== "text")).toEqual([
      { kind: "filler", text: "um" }, { kind: "filler", text: "uh" }, { kind: "pause", duration_ms: 2100 },
      { kind: "filler", text: "um" }, { kind: "filler", text: "uh" },
    ]);
    expect(feedback.transcript[0]).toEqual({ kind: "text", text: "Two years ago I stood in front of" });
  });

  it("asks a Free member to rate a take once the free analysis is used", async () => {
    const view = (await loadTake(users.free, journeyId("free"), takeId("free", 2, 1)))!;
    expect(`Day ${view.day.day_number}, take ${view.take.take_number}`).toBe("Day 2, take 1");
    expect(view.mode).toBe("self_rating");
    expect(view.self_rating).toBeNull();
    expect(view.feedback).toEqual({ status: "none" });
    expect(formatDuration(view.take.duration_ms)).toBe("01:44");
    expect((view.take.duration_ms! / 1000) - view.journey.take_seconds).toBe(14);
    expect(view.free_feedback_take).toEqual({ id: takeId("free", 1, 2), plan_id: journeyId("free"), day_number: 1 });
    const firstDay = (await loadTake(users.free, journeyId("free"), takeId("free", 1, 2)))!;
    expect(firstDay.mode).toBe("feedback");
    expect(firstDay.feedback.status).toBe("ready");
  });

  it("asks a Free member to rate a take whose analysis failed once the free analysis went to another take", async () => {
    const failed = (id: string, userId: string) => db.sqlite.prepare(
      `INSERT INTO recording_feedback(recording_id, user_id, status, ui_locale, error, created_at, updated_at)
       VALUES(?, ?, 'failed', 'en', 'transcribe_failed', 1, 1)`,
    ).run(id, userId);
    failed(takeId("free", 2, 1), "dev-free");
    try {
      const view = (await loadTake(users.free, journeyId("free"), takeId("free", 2, 1)))!;
      expect(view.feedback.status).toBe("failed");
      expect(view.mode).toBe("self_rating");
    } finally {
      db.sqlite.prepare("DELETE FROM recording_feedback WHERE recording_id = ?").run(takeId("free", 2, 1));
    }
  });

  it("offers a former Pro member's FreeResult only an analysis that is ready, never the take itself", async () => {
    const id = takeId("dan-after", 1, 2);
    const stored = db.sqlite.prepare("SELECT * FROM recording_feedback WHERE recording_id = ?").get(id) as Record<string, string | number | null>;
    db.sqlite.prepare("UPDATE recording_feedback SET status = 'failed', feedback_json = NULL, metrics_json = NULL, error = 'transcribe_failed' WHERE recording_id = ?").run(id);
    try {
      const lapsed = { ...users["dan-after"], polar_pro_until: 0, sepay_pro_until: 0 };
      const view = (await loadTake(lapsed, journeyId("dan-after"), id))!;
      expect(view.mode).toBe("self_rating");
      expect(view.free_feedback_take?.id).toBeDefined();
      expect(view.free_feedback_take?.id).not.toBe(id);
      const linked = db.sqlite.prepare("SELECT status FROM recording_feedback WHERE recording_id = ?").get(view.free_feedback_take!.id) as { status: string };
      expect(linked.status).toBe("ready");
    } finally {
      db.sqlite.prepare("UPDATE recording_feedback SET status = ?, feedback_json = ?, metrics_json = ?, error = ? WHERE recording_id = ?")
        .run(stored.status, stored.feedback_json, stored.metrics_json, stored.error, id);
    }
  });

  it("keeps a failed analysis that can be asked for again on Feedback, with Try again", async () => {
    const id = takeId("dan-after", 9, 1);
    const stored = db.sqlite.prepare("SELECT * FROM recording_feedback WHERE recording_id = ?").get(id) as Record<string, string | number | null>;
    db.sqlite.prepare("UPDATE recording_feedback SET status = 'failed', feedback_json = NULL, metrics_json = NULL, error = 'transcribe_failed' WHERE recording_id = ?").run(id);
    try {
      const view = (await loadTake(users["dan-after"], journeyId("dan-after"), id))!;
      expect(view.feedback.status).toBe("failed");
      expect(view.mode).toBe("feedback");
    } finally {
      db.sqlite.prepare("UPDATE recording_feedback SET status = ?, feedback_json = ?, metrics_json = ?, error = ? WHERE recording_id = ?")
        .run(stored.status, stored.feedback_json, stored.metrics_json, stored.error, id);
    }
  });
});

describe("A finished journey", () => {
  it("sums up the journey as the Complete artboard does", async () => {
    const view = (await loadComplete(users.done, journeyId("done")))!;
    expect(view.name).toBe("Dan");
    expect(`${view.recorded_days}/${view.journey.days}`).toBe("30/30");
    expect([view.takes, view.minutes]).toEqual([37, 44]);
    expect([formatDuration(view.first_take!.duration_ms), formatDuration(view.last_take!.duration_ms)]).toEqual(["01:52", "01:29"]);
    expect(view.fillers_per_minute).toEqual({ first: 4.8, last: 1.2 });
    expect(view.pace.first).toEqual({ kind: "slow", percent: 14 });
    expect(view.pace.last?.kind).toBe("on_target");
    expect(view.long_pauses).toEqual({ first: 5, last: 1 });
    expect(view.confidence).toEqual({ first: 2, last: 4 });
  });

  it("feeds the share card", async () => {
    expect(await loadShareCard(users.done, journeyId("done"))).toMatchObject({
      name: "Dan", recorded_days: 30, minutes: 44, fillers_per_minute: { first: 4.8, last: 1.2 }, confidence: { first: 2, last: 4 },
      journey: { take_seconds: 90 },
    });
    expect(await loadShareCard(users.dan, journeyId("dan"))).toBeNull();
  });
});

describe("The speaker profile", () => {
  it("reads Dan's older profile without losing a word: his audience text is the needs, his goals his journeys' picks and Other", async () => {
    expect(await loadSpeakerProfile(users.dan.id)).toEqual({
      name: "Dan",
      work: "Software engineer for 8 years, training to become a tech influencer.",
      audience: { picks: [], other: "", needs: "Developers who build in public" },
      goal: { picks: ["personal_brand", "speak_up_in_meetings"], other: "Personal brand, tech videos" },
      story: "At his first meetup talk the demo broke in front of forty developers, and he told the story of the tool instead.",
      belief: "People remember what you say when the demo fails, not how smoothly it ran.",
      improve: "Fillers before numbers\nLong pauses mid-paragraph",
    });
  });

  it("loads profile@example.com with the MeProfile board's sample", async () => {
    const me = await loadMe(users.profile);
    expect([me.name, me.email, me.membership.is_pro]).toEqual(["Dan", "profile@example.com", true]);
    expect(me.profile).toEqual({
      name: "Dan",
      work: "Software engineer for 8 years, building a reading app for kids.",
      audience: { picks: ["social_media", "customers"], other: "", needs: "Developers who want to grow online, and parents of young readers." },
      goal: { picks: ["personal_brand", "create_content"], other: "" },
      story: "My first talk at a meetup: I froze for ten seconds, then told the room I was terrified. They laughed, and the rest went fine. "
        + "Since then, when I\u2019m nervous I say so, and the room is on my side from the first minute. I open most videos that way now, "
        + "and those are the ones people finish.",
      belief: "Engineers who explain their work well get promoted faster than the ones who only write good code.",
      improve: "",
    });
  });

  it("stores the seeded picks with the audience and goals a save derives from them", async () => {
    const row = db.sqlite.prepare("SELECT profile_json FROM personas WHERE user_id = ?").get(users.profile.id) as { profile_json: string };
    const profile = await loadSpeakerProfile(users.profile.id);
    expect(JSON.parse(row.profile_json)).toMatchObject(profileKeys({ audience: profile!.audience, goal: profile!.goal }));
  });

  it("has none for someone whose setup has not written one", async () => {
    expect(await loadSpeakerProfile("dev-nobody")).toBeNull();
  });
});

describe("Me and Pro", () => {
  it("shows the profile, reminder, membership and storage of Me", async () => {
    const me = await loadMe(users.dan);
    expect([me.name, me.email]).toEqual(["Dan", "dan@example.com"]);
    expect(me.profile).toEqual(await loadSpeakerProfile(users.dan.id));
    expect(me.reminder).toEqual({ enabled: true, hour: 20 });
    expect(me.membership).toMatchObject({ is_pro: true, source: "polar", polar_customer: true });
    expect(formatLongDate(me.membership.pro_until!, me.timezone)).toBe("Dec 29, 2026");
    expect(formatBytes(me.storage.used_bytes)).toBe("312 MB");
    expect(me.storage.quota_bytes).toBe(PRO_QUOTA_BYTES);
    expect((await loadMe(users.free)).membership.is_pro).toBe(false);
  });

  it("offers VietQR to visitors in Vietnam only", () => {
    const vietnam = loadPro(null, new Headers({ "cf-ipcountry": "VN" }));
    expect(vietnam).toMatchObject({ country: "VN", vietqr: true, yearly_savings_percent: 57, membership: null });
    expect(vietnam.prices).toEqual({ monthly: { usd: 19, vnd: 500_000 }, yearly: { usd: 99, vnd: 2_499_000 } });
    expect(loadPro(users.free, new Headers({ "cf-ipcountry": "US" }))).toMatchObject({ country: "US", vietqr: false, membership: { is_pro: false } });
    expect(loadPro(users.dan, new Headers())).toMatchObject({ vietqr: false, membership: { is_pro: true, polar_subscription_active: true } });
  });
});

describe("A take's GIF preview", () => {
  it("is offered where the take's picture is shown, and only for a take that has one", async () => {
    const dayEight = takeId("dan", 8, 2);
    const setPreview = (id: string, key: string | null) =>
      db.sqlite.prepare("UPDATE recordings SET preview_r2_key = ? WHERE id = ?").run(key, id);
    const ends = (await loadComplete(users.done, journeyId("done")))!;
    setPreview(dayEight, `users/dev-dan/recordings/${dayEight}/preview-1.gif`);
    setPreview(ends.first_take!.take_id, "users/dev-done/recordings/first/preview-1.gif");
    try {
      const takes = (await loadTakes(users.dan, journeyId("dan")))!.weeks.flatMap((week) => week.takes);
      expect(takes.filter((take) => take.has_preview).map((take) => take.id)).toEqual([dayEight]);
      const day = (await loadDay(users.dan, journeyId("dan"), 8))!;
      expect(day.takes.map((take) => [take.take_number, take.has_preview])).toEqual([[2, true], [1, false]]);
      expect((await loadTake(users.dan, journeyId("dan"), dayEight))!.take.has_preview).toBe(true);
      expect((await loadTake(users.dan, journeyId("dan"), takeId("dan", 8, 1)))!.take.has_preview).toBe(false);
      const complete = (await loadComplete(users.done, journeyId("done")))!;
      expect([complete.first_take!.has_preview, complete.last_take!.has_preview]).toEqual([true, false]);
    } finally {
      setPreview(dayEight, null);
      setPreview(ends.first_take!.take_id, null);
    }
  });
});

describe("A journey recorded out of order on Pro", () => {
  const SUNDAY = "2026-11-29T18:48:00+07:00";
  const AHEAD = takeId("dan", 12, 1);
  let seeded: { db: SqliteD1; binding: unknown };

  // Dan records Day 12 ahead on Monday evening, with Day 9 still to record.
  beforeAll(() => {
    seeded = { db, binding: workerEnv.DB };
    db = new SqliteD1().migrate({ seed: true });
    workerEnv.DB = db.binding();
    const monday = Date.parse("2026-11-30T19:30:00+07:00");
    db.sqlite.prepare("UPDATE plan_days SET completed_at = ?, completed_local_date = '2026-11-30' WHERE plan_id = ? AND day_number = 12")
      .run(monday, journeyId("dan"));
    db.sqlite.prepare(
      `INSERT INTO recordings (id, user_id, plan_id, day_number, kind, mime_type, r2_key, status, created_at)
       VALUES (?, 'dev-dan', ?, 12, 'video', 'video/webm', ?, 'ready', ?)`,
    ).run(AHEAD, journeyId("dan"), `users/dev-dan/recordings/${AHEAD}.webm`, monday);
  });

  afterAll(() => {
    db = seeded.db;
    workerEnv.DB = seeded.binding;
    workerEnv.DEV_NOW = SUNDAY;
  });

  const explain = async () => (await loadToday(users.dan)).journeys.find((journey) => journey.id === journeyId("dan"));

  it("shows Monday as recorded today, with Day 9 opening at midnight", async () => {
    workerEnv.DEV_NOW = "2026-11-30T21:00:00+07:00";
    expect(await explain()).toMatchObject({ state: "done", day_number: 12, take_id: AHEAD, next_day_number: 9 });
    expect((await loadTakes(users.dan, journeyId("dan")))!.open_day).toBeNull();
    const nine = (await loadDay(users.dan, journeyId("dan"), 9))!;
    expect([nine.day.state, nine.day.recordable, nine.open_day_number]).toEqual(["midnight", true, null]);
  });

  it("opens Day 9 on Tuesday, with Day 10 at midnight and Day 13 still ahead", async () => {
    workerEnv.DEV_NOW = "2026-12-01T18:48:00+07:00";
    expect(await explain()).toMatchObject({ state: "waiting", day_number: 9 });
    expect((await loadTakes(users.dan, journeyId("dan")))!.open_day).toBe(9);
    const plan = (await loadJourney(users.dan, journeyId("dan")))!;
    expect(plan.weeks[1].days.map((day) => day.state)).toEqual(["done", "today", "midnight", "locked", "done", "locked", "locked"]);
    const thirteen = (await loadDay(users.dan, journeyId("dan"), 13))!;
    expect([thirteen.day.state, thirteen.day.availability, thirteen.day.recordable, thirteen.open_day_number])
      .toEqual(["locked", "locked", true, 9]);
  });
});
