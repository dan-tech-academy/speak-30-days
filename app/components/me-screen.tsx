"use client";

import Link from "./ui/link";
import { useCallback, useState } from "react";
import { formatHour } from "@/lib/format";
import { AppBar } from "./ui/app-bar";
import { ChevronDownIcon } from "./ui/icons";
import { Meter } from "./ui/meter";
import { ProChip } from "./ui/pro-chip";
import { TabBar } from "./ui/tab-bar";
import { TopNav } from "./ui/top-nav";
import { MeManageLink, MeReminderSwitch, MeSignOut } from "./me-actions";
import { MeProfileDialog } from "./me-profile-dialog";
import { meHeading, type MeProfile, type MeScreenView } from "./me-view";
import { ReminderTimeDialog } from "./reminder-time-dialog";
import { useReminderSetting } from "./use-reminder-setting";

type SheetKind = "profile" | "time";
type Size = "phone" | "desk";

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

/** "Speaker profile" with Edit, and the Work, Audience and Goal rows. */
function ProfileSection({ state, labelId }: { state: MeState; labelId: string }) {
  const { profile } = state;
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
        <dl className="stack" style={{ "--gap": "12px" }}>
          <div className="me-kv"><dt>Work</dt><dd>{profile.work}</dd></div>
          <div className="me-kv"><dt>Audience</dt><dd>{profile.audience}</dd></div>
          <div className="me-kv"><dt>Goal</dt><dd>{profile.goal}</dd></div>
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
            {time}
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
              <Link className="btn btn-quiet btn-sm me-act" href="/pro">Go Pro</Link>
            </>
          )}
        </div>
        <div className="stack" style={{ "--gap": "8px" }}>
          <div className="row between">
            <span className="small muted">Storage</span>
            <span className="small strong">{storage.label}</span>
          </div>
          {/* Pro's tiny share keeps a visible stub; MeFree draws its fill without one. */}
          <Meter value={storage.percent} label={`${storage.label} used`} fillStyle={membership.pro ? { minWidth: "6px" } : undefined} />
        </div>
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

/** Me, MeEditProfile, MeReminderTime and MeFree: below 900px. */
function PhoneMe({ state }: { state: MeState }) {
  const heading = meHeading(state.profile, state.view.email);
  return (
    <div className="s30 phone only-phone">
      <AppBar brandHref="/today">
        <ProChip />
      </AppBar>

      <main className="screen" style={{ "--gap": "24px", paddingTop: "10px" }}>
        <section className="row" style={{ "--gap": "14px" }} aria-label="Account">
          <span className="avatar" aria-hidden="true">{heading.initial}</span>
          <div className="stack grow" style={{ "--gap": "2px" }}>
            <h1 className="display d-m">{heading.name}</h1>
            <p className="caption">{state.view.email}</p>
          </div>
        </section>

        <ProfileSection state={state} labelId="me-profile" />
        <ReminderSection state={state} labelId="me-remind" />
        <MembershipSection state={state} labelId="me-plan" />

        <MeSignOut className="btn btn-block me-out" />
      </main>

      <TabBar active="me" />

      <MeSheets state={state} center={false} />
    </div>
  );
}

/**
 * DeskMe, DeskMeEditProfile, DeskMeReminderTime and DeskMeFree: from 900px. The section ids differ from
 * the phone markup's, which is on the same page.
 */
function DeskMe({ state }: { state: MeState }) {
  const heading = meHeading(state.profile, state.view.email);
  return (
    <div className="s30 only-desk">
      <div className="me-page">
        <TopNav active="me">
          <ProChip />
        </TopNav>

        <main className="a-main stack" style={{ "--gap": "28px" }}>
          <section className="row" style={{ "--gap": "16px" }} aria-label="Account">
            <span className="avatar me-avatar" aria-hidden="true">{heading.initial}</span>
            <div className="stack grow" style={{ "--gap": "2px" }}>
              <h1 className="display" style={{ fontSize: "40px" }}>{heading.name}</h1>
              <p className="caption">{state.view.email}</p>
            </div>
          </section>

          <div className="me-grid">
            <ProfileSection state={state} labelId="dme-profile" />

            <div className="stack" style={{ "--gap": "24px" }}>
              <ReminderSection state={state} labelId="dme-remind" />
              <MembershipSection state={state} labelId="dme-plan" />
            </div>
          </div>

          <MeSignOut className="btn me-out" />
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
