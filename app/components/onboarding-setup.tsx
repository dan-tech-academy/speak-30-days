"use client";

import Link from "./ui/link";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import {
  MAX_FOCUS_LENGTH, MAX_SPEAKING_STYLE_OTHER_LENGTH, SPEAKING_STYLE_KEYS, SPEAKING_STYLES, type JourneyDays, type TakeSeconds,
} from "@/lib/journey-rules";
import {
  SCRIPT_LANGUAGES, defaultChoices, missingStep, setupBar, stepPath, type JourneyChoices, type JourneyFlow,
} from "@/lib/onboarding-flow";
import { useJourneyDraft } from "./onboarding-draft";
import { byWidth, SetupPhoneTop, SetupTop, useWideLayout } from "./onboarding-layout";
import { ChevronDownIcon } from "./ui/icons";
import { Picks } from "./ui/picks";
import { Seg, type SegOption } from "./ui/seg";
import { Switch } from "./ui/switch";
import { RevealText } from "./reveal-text";

const DAY_OPTIONS: ReadonlyArray<SegOption<string>> = [
  { value: "30", label: "30" },
  { value: "60", label: "60" },
  { value: "90", label: "90" },
];

const LENGTH_OPTIONS: ReadonlyArray<SegOption<string>> = [
  { value: "60", label: "60 s" },
  { value: "90", label: "90 s" },
  { value: "120", label: "120 s" },
];

/**
 * OnbSetupStyle and DeskOnbSetupStyle, which NewSetup and DeskNewSetup share for a later journey: the
 * journey's days, take length, script language, speaking style (optional, several at once, with Other) and
 * focus, and the daily reminder. "Create my N-day journey" opens the device check, which writes the journey.
 */
export function OnbSetupScreen({
  flow,
  reminder,
  hours,
  hasProfile,
}: {
  flow: JourneyFlow;
  /** The account's reminder, shown until the person changes it here. */
  reminder: { enabled: boolean; hour: number };
  /** Every hour of the day with its label ("8:00 PM"), formatted on the server. */
  hours: ReadonlyArray<{ value: number; label: string }>;
  hasProfile: boolean;
}) {
  const wide = useWideLayout();
  const router = useRouter();
  const { draft, update, latest } = useJourneyDraft();
  const choices = draft.choices ?? defaultChoices(reminder);

  function change(patch: Partial<JourneyChoices>) {
    update({ choices: { ...(latest.current.choices ?? defaultChoices(reminder)), ...patch } });
  }

  function onCreate(event: MouseEvent<HTMLAnchorElement>) {
    // The choices on screen are kept even when none was changed; the device check writes the journey from them.
    const missing = missingStep(flow, update({ choices }), hasProfile);
    // A step skipped by typing an address is asked for before the journey is written.
    if (missing) {
      event.preventDefault();
      router.push(stepPath(flow, missing));
    }
  }

  const cards = (
    <>
      <section className="card stack" style={{ "--gap": "18px" }}>
        <div className="field">
          <p className="field-label" id="setup-days-label">Days</p>
          <Seg
            options={DAY_OPTIONS}
            value={String(choices.days)}
            onChange={(value) => change({ days: Number(value) as JourneyDays })}
            slide="3"
            labelledBy="setup-days-label"
          />
        </div>
        <div className="field">
          <p className="field-label" id="setup-length-label">Take length</p>
          <Seg
            options={LENGTH_OPTIONS}
            value={String(choices.take_seconds)}
            onChange={(value) => change({ take_seconds: Number(value) as TakeSeconds })}
            slide="3"
            labelledBy="setup-length-label"
          />
        </div>
      </section>

      <section className="card field">
        <label className="field-label" htmlFor="setup-language">Script language</label>
        <div className="setup-pick">
          <select
            className="input setup-select"
            id="setup-language"
            name="language"
            value={choices.language}
            onChange={(event) => change({ language: event.target.value })}
          >
            {SCRIPT_LANGUAGES.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
          </select>
          <ChevronDownIcon className="is-s" />
        </div>
      </section>

      <section className="card field">
        <Picks
          id="setup-style"
          name="style"
          label="Speaking style"
          keys={SPEAKING_STYLE_KEYS}
          labels={SPEAKING_STYLES}
          picks={choices.speaking_style}
          onPicks={(speaking_style) => change({ speaking_style })}
          other={choices.speaking_style_other}
          onOther={(speaking_style_other) => change({ speaking_style_other })}
          otherLabel="Your own speaking style"
          otherMax={MAX_SPEAKING_STYLE_OTHER_LENGTH}
        />
      </section>

      <section className="card field">
        <label className="field-label" htmlFor="setup-focus">What should the AI focus on?</label>
        <textarea
          className="input"
          id="setup-focus"
          name="focus"
          rows={3}
          maxLength={MAX_FOCUS_LENGTH}
          value={choices.focus}
          onChange={(event) => change({ focus: event.target.value })}
        ></textarea>
      </section>

      <section className="card row between">
        <div className="row" style={{ "--gap": "10px" }}>
          <label className="strong" htmlFor="setup-time">Remind me at</label>
          <div className="setup-pick">
            <select
              className="input setup-select setup-time"
              id="setup-time"
              name="time"
              value={choices.reminder_hour}
              onChange={(event) => change({ reminder_hour: Number(event.target.value) })}
            >
              {hours.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
            <ChevronDownIcon className="is-s" />
          </div>
        </div>
        <label style={{ display: "inline-flex", minHeight: "44px", alignItems: "center", cursor: "pointer" }}>
          <input
            className="sr-only"
            type="checkbox"
            name="reminder"
            aria-label="Email reminder"
            checked={choices.reminder_enabled}
            onChange={(event) => change({ reminder_enabled: event.target.checked })}
          />
          <Switch on={choices.reminder_enabled} />
        </label>
      </section>
    </>
  );

  const create = <span key={choices.days} className="m-roll">{`Create my ${choices.days}-day journey`}</span>;
  const check = stepPath(flow, "check");
  const bar = setupBar(flow, "setup");

  const phone = (
    <div className="s30 phone only-phone">
      <SetupPhoneTop bar={bar} />

      <main className="screen" style={{ "--gap": "12px", paddingTop: "30px" }}>
        <h1 className="display d-l" style={{ marginBottom: "12px" }}><RevealText text="Set up your journey." /></h1>
        {cards}
      </main>

      <div className="dock is-sticky m-dock">
        <Link className="btn btn-air btn-lg btn-block m-sheen" href={check} onClick={onCreate}>{create}</Link>
      </div>
    </div>
  );

  // The large screen: the question on the left; the choices and the action after them on the right.
  const desk = (
    <div className="s30 only-desk">
      <div className="ob-page">
        <SetupTop bar={bar} />

        <main className="a-main ob-main">
          <div className="a-cols ob-cols">
            <div className="ob-head">
              <h1 className="display ob-title"><RevealText text="Set up your journey." /></h1>
            </div>

            <div className="stack" style={{ "--gap": "12px" }}>
              {cards}
              <Link className="btn btn-air btn-lg btn-block m-sheen" href={check} onClick={onCreate} style={{ marginTop: "12px" }}>{create}</Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );

  return byWidth(wide, phone, desk);
}
