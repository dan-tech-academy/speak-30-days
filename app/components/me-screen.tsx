"use client";

import Link from "./ui/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { formatHour } from "@/lib/format";
import { AppBar } from "./ui/app-bar";
import { ChevronDownIcon } from "./ui/icons";
import { Meter } from "./ui/meter";
import { ProChip } from "./ui/pro-chip";
import { RevealText } from "./reveal-text";
import { TabBar } from "./ui/tab-bar";
import { TopNav } from "./ui/top-nav";
import { MeManageLink, MeReminderSwitch, MeSignOut } from "./me-actions";
import { MeProfileDialog } from "./me-profile-dialog";
import { meHeading, meRows, type MeProfile, type MeRow, type MeScreenView } from "./me-view";
import { ReminderTimeDialog } from "./reminder-time-dialog";
import { useReminderSetting } from "./use-reminder-setting";

type SheetKind = "profile" | "time";
type Size = "phone" | "desk";

// A row of the speaker profile with nothing in it.
const NOT_ADDED = "Not added yet";

/** What both sizes of the screen show and do; the screen holds it, so a resize shows the same state. */
type MeState = {
  view: MeScreenView;
  profile: MeProfile;
  hour: number;
  reminderOn: boolean;
  toggleReminder: () => void;
  /** The dialog open in this size's markup, if any. */
  sheet: SheetKind | null;
  open: (kind: SheetKind) => void;
  close: () => void;
  saveProfile: (profile: MeProfile) => void;
  saveHour: (hour: number) => void;
};

/**
 * Whether a text runs past three lines: its height in full against its height shut. The class that shuts it is
 * put back as it was before the browser paints.
 */
function runsLong(text: HTMLElement): boolean {
  const shut = text.classList.contains("is-shut");
  text.classList.add("is-shut");
  const shutHeight = text.getBoundingClientRect().height;
  text.classList.remove("is-shut");
  const fullHeight = text.getBoundingClientRect().height;
  if (shut) text.classList.add("is-shut");
  return fullHeight > shutHeight + 1;
}

/**
 * The text of a profile row, a line per item. Longer than three lines, it shows three and "Show more", then all
 * of it and "Show less". It is measured where the window shows it: the markup of the other size, which is on
 * the same page, measures nothing until a resize shows it. It is measured again whenever its size changes, as
 * after a resize, and once the page's font is in.
 */
function RowText({ id, lines }: { id: string; lines: readonly string[] }) {
  const text = useRef<HTMLParagraphElement>(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const element = text.current;
    if (!element) return undefined;
    let live = true;
    let frame = 0;
    const measure = () => {
      if (!live) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (element.getClientRects().length > 0) setLong(runsLong(element));
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    void document.fonts?.ready.then(measure);
    return () => {
      live = false;
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      {/* Shut from the start, so a long text never shows in full before it is measured. */}
      <p ref={text} id={id} className={open ? "me-story" : "me-story is-shut"}>
        {lines.map((line, index) => <Fragment key={index}>{index > 0 && <br />}{line}</Fragment>)}
      </p>
      {long && (
        <button className="btn btn-quiet btn-sm me-more" type="button" aria-controls={id} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </>
  );
}

/**
 * A row of the speaker profile: its label above the chips of the picks and Other, and the text under them, or
 * "Not added yet". The value comes into focus after its label, and a value just saved does so again.
 */
function ProfileRow({ row, textId }: { row: MeRow; textId: string }) {
  const value = [...row.chips, ...row.lines].join("\n");
  return (
    <div className="me-kv">
      <dt>{row.label}</dt>
      {value ? (
        <dd key={value}>
          {row.chips.length > 0 && (
            <ul className="me-tags">
              {row.chips.map((chip, index) => <li key={index} className="chip">{chip}</li>)}
            </ul>
          )}
          {row.lines.length > 0 && <RowText id={textId} lines={row.lines} />}
        </dd>
      ) : (
        <dd className="me-none">{NOT_ADDED}</dd>
      )}
    </div>
  );
}

/**
 * "Speaker profile" with Edit, and its rows: Work, Audience, Goal, Story, Belief and To improve. The ids of the
 * rows' texts start with `idPrefix`, since the phone and large-screen markups are on the same page.
 */
function ProfileSection({ state, labelId, idPrefix }: { state: MeState; labelId: string; idPrefix: string }) {
  return (
    <section className="me-sec" aria-labelledby={labelId}>
      <div className="row between me-h" style={{ margin: "-10px 0" }}>
        <h2 id={labelId} className="title">Speaker profile</h2>
        {state.view.profileMissing ? (
          // No profile to edit yet: setup asks for it (owner, 2026-11-30); its first step is the goal.
          <Link className="btn btn-quiet btn-sm me-act" href="/onboarding/goal">Edit</Link>
        ) : (
          <button className="btn btn-quiet btn-sm me-act" type="button" aria-haspopup="dialog" onClick={() => state.open("profile")}>Edit</button>
        )}
      </div>
      <div className="card" style={{ padding: "18px 20px" }}>
        <dl className="stack" style={{ "--gap": "16px" }}>
          {meRows(state.profile).map((row) => <ProfileRow key={row.key} row={row} textId={`${idPrefix}-${row.key}`} />)}
        </dl>
      </div>
    </section>
  );
}

/** "Reminder": the time button, which opens the time dialog, and the switch. */
function ReminderSection({ state, labelId }: { state: MeState; labelId: string }) {
  const time = formatHour(state.hour);
  return (
    <section className="me-sec" aria-labelledby={labelId}>
      <h2 id={labelId} className="title me-h">Reminder</h2>
      <div className="card row between" style={{ padding: "12px 20px" }}>
        <p className="row me-t" style={{ "--gap": "10px" }}>
          Email at{" "}
          <button
            className="btn btn-line btn-sm me-time"
            type="button"
            aria-haspopup="dialog"
            aria-label={`Change reminder time, now ${time}`}
            onClick={() => state.open("time")}
          >
            <span key={time} className="m-roll">{time}</span>
            <ChevronDownIcon className="is-s" />
          </button>
        </p>
        <MeReminderSwitch on={state.reminderOn} onToggle={state.toggleReminder} />
      </div>
    </section>
  );
}

/** "Membership": Pro until its end date with Manage, or Free with Go Pro (MeFree), and the storage meter. */
function MembershipSection({ state, labelId }: { state: MeState; labelId: string }) {
  const { membership, storage } = state.view;
  return (
    <section className="me-sec" aria-labelledby={labelId}>
      <h2 id={labelId} className="title me-h">Membership</h2>
      <div className="card stack" style={{ "--gap": "10px", padding: "10px 20px 20px" }}>
        <div className="row between">
          {membership.pro ? (
            <>
              <p className="me-t">{membership.until}</p>
              <MeManageLink portal={membership.portal} />
            </>
          ) : (
            <>
              <p className="me-t">Free</p>
              <Link className="btn btn-quiet btn-sm me-act m-shine" href="/pro">Go Pro</Link>
            </>
          )}
        </div>
        <div className="stack" style={{ "--gap": "8px" }}>
          <div className="row between">
            <span className="small muted">Storage</span>
            <span className="small strong"><StorageLabel label={storage.label} /></span>
          </div>
          {/* Pro's storage has no limit, so only Free draws the share it has used. */}
          {storage.percent !== null && <Meter value={storage.percent} label={`${storage.label} used`} />}
        </div>
      </div>
    </section>
  );
}

/** "31 MB of 100 MB" or "312 MB of unlimited", its amount used a figure that counts up as the page opens (motion.ts). */
function StorageLabel({ label }: { label: string }) {
  const [, used, rest] = /^([\d.,]+)(\s.*)$/.exec(label) ?? [];
  if (!used || rest === undefined) return label;
  return <><span className="m-count">{used}</span>{rest}</>;
}

/**
 * The avatar, the name, and the email under it with Sign out beside it. The initial lands in its circle and the
 * name's words come into focus; both are keyed by what they show, so a name just saved arrives again.
 */
function AccountHeading({ state, desk }: { state: MeState; desk: boolean }) {
  const heading = meHeading(state.profile, state.view.email);
  return (
    <section className="row" style={{ "--gap": desk ? "16px" : "14px" }} aria-label="Account">
      <span className={desk ? "avatar me-avatar" : "avatar"} aria-hidden="true">
        <span key={heading.initial} className="m-letter">{heading.initial}</span>
      </span>
      <div className="stack grow" style={{ "--gap": "2px" }}>
        <h1 className={desk ? "display" : "display d-m"} style={desk ? { fontSize: "40px" } : undefined}>
          <RevealText key={heading.name} text={heading.name} />
        </h1>
        <MeSignOut email={state.view.email} />
      </div>
    </section>
  );
}

/** The profile or time dialog open in one size's markup, where its artboard places it. */
function MeSheets({ state, center }: { state: MeState; center: boolean }) {
  if (state.sheet === "profile") {
    return <MeProfileDialog profile={state.profile} center={center} onClose={state.close} onSaved={state.saveProfile} />;
  }
  if (state.sheet === "time") {
    return <ReminderTimeDialog hour={state.hour} center={center} onClose={state.close} onSaved={state.saveHour} />;
  }
  return null;
}

/**
 * MeProfile: below 900px. Its sheets (MeProfileEdit, MeProfileEditMore, MeProfileEditError, the reminder time) rise
 * from the bottom, and Free shows Go Pro.
 */
function PhoneMe({ state }: { state: MeState }) {
  return (
    <div className="s30 phone only-phone">
      <AppBar brandHref="/today">
        <ProChip />
      </AppBar>

      <main className="screen" style={{ "--gap": "24px", paddingTop: "10px" }}>
        <AccountHeading state={state} desk={false} />

        <ProfileSection state={state} labelId="me-profile" idPrefix="me" />
        <ReminderSection state={state} labelId="me-remind" />
        <MembershipSection state={state} labelId="me-plan" />
      </main>

      <TabBar active="me" />

      <MeSheets state={state} center={false} />
    </div>
  );
}

/**
 * DeskMeProfile: from 900px, with its dialogs (DeskMeProfileEdit, DeskMeProfileEditMore, the reminder time) in the
 * middle. The ids differ from the phone markup's, which is on the same page.
 */
function DeskMe({ state }: { state: MeState }) {
  return (
    <div className="s30 only-desk">
      <div className="me-page">
        <TopNav active="me">
          <ProChip />
        </TopNav>

        <main className="a-main stack" style={{ "--gap": "28px" }}>
          <AccountHeading state={state} desk />

          <div className="me-grid">
            <ProfileSection state={state} labelId="dme-profile" idPrefix="dme" />

            <div className="stack" style={{ "--gap": "24px" }}>
              <ReminderSection state={state} labelId="dme-remind" />
              <MembershipSection state={state} labelId="dme-plan" />
            </div>
          </div>
        </main>

        <MeSheets state={state} center />
      </div>
    </div>
  );
}

/**
 * The Me screen: the phone markup below 900px and the large-screen markup from 900px. "Edit" opens the
 * speaker profile dialog and the time button the reminder time dialog, each in the markup it was pressed
 * in: at the bottom on the phone, in the middle on a large screen.
 */
export function MeScreen({ view }: { view: MeScreenView }) {
  const [profile, setProfile] = useState(view.profile);
  const [hour, setHour] = useState(view.reminder.hour);
  const [reminderOn, toggle] = useReminderSetting(view.reminder.on);
  const [sheet, setSheet] = useState<{ kind: SheetKind; size: Size } | null>(null);
  const close = useCallback(() => setSheet(null), []);

  const state = (size: Size): MeState => ({
    view,
    profile,
    hour,
    reminderOn,
    toggleReminder: () => void toggle(),
    sheet: sheet?.size === size ? sheet.kind : null,
    open: (kind) => setSheet({ kind, size }),
    close,
    saveProfile: (saved) => {
      setProfile(saved);
      setSheet(null);
    },
    saveHour: (saved) => {
      setHour(saved);
      setSheet(null);
    },
  });

  return (
    <>
      <PhoneMe state={state("phone")} />
      <DeskMe state={state("desk")} />
    </>
  );
}
