import { AppBar } from "./ui/app-bar";
import { ProChip } from "./ui/chip";
import { ChevronDownIcon } from "./ui/icons";
import { Meter } from "./ui/meter";
import { TabBar } from "./ui/tab-bar";
import { MeManageLink, MeReminderSwitch, MeSignOut } from "./me-actions";
import type { MeScreenView } from "./me-view";

/**
 * The Me artboard. Drawn for the phone only, so a large window shows it in the centred phone column.
 * "Edit" and the reminder time are drawn without an action: their dialogs (MeEditProfile,
 * MeReminderTime) wait for the owner's approval.
 */
export function MeScreen({ view }: { view: MeScreenView }) {
  return (
    <div className="s30 phone phone-column">
      <AppBar brandHref="/today">
        <ProChip />
      </AppBar>

      <main className="screen" style={{ "--gap": "24px", paddingTop: "10px" }}>
        <section className="row" style={{ "--gap": "14px" }} aria-label="Account">
          <span className="avatar" aria-hidden="true">{view.initial}</span>
          <div className="stack grow" style={{ "--gap": "2px" }}>
            <h1 className="display d-m">{view.name}</h1>
            <p className="caption">{view.email}</p>
          </div>
        </section>

        <section className="me-sec" aria-labelledby="me-profile">
          <div className="row between me-h" style={{ margin: "-10px 0" }}>
            <h2 id="me-profile" className="title">Speaker profile</h2>
            <button className="btn btn-quiet btn-sm me-act" type="button">Edit</button>
          </div>
          <div className="card" style={{ padding: "18px 20px" }}>
            <dl className="stack" style={{ "--gap": "12px" }}>
              <div className="me-kv"><dt>Work</dt><dd>{view.profile.work}</dd></div>
              <div className="me-kv"><dt>Audience</dt><dd>{view.profile.audience}</dd></div>
              <div className="me-kv"><dt>Goal</dt><dd>{view.profile.goal}</dd></div>
            </dl>
          </div>
        </section>

        <section className="me-sec" aria-labelledby="me-remind">
          <h2 id="me-remind" className="title me-h">Reminder</h2>
          <div className="card row between" style={{ padding: "12px 20px" }}>
            <p className="row me-t" style={{ "--gap": "10px" }}>
              Email at{" "}
              <a
                className="btn btn-line btn-sm me-time"
                href="#me-remind"
                aria-label={`Change reminder time, now ${view.reminder.time}`}
              >
                {view.reminder.time}
                <ChevronDownIcon className="is-s" />
              </a>
            </p>
            <MeReminderSwitch initialOn={view.reminder.on} />
          </div>
        </section>

        <section className="me-sec" aria-labelledby="me-plan">
          <h2 id="me-plan" className="title me-h">Membership</h2>
          <div className="card stack" style={{ "--gap": "10px", padding: "10px 20px 20px" }}>
            {view.proUntil !== null && (
              <div className="row between">
                <p className="me-t">{view.proUntil}</p>
                <MeManageLink portal={view.portal} />
              </div>
            )}
            <div className="stack" style={{ "--gap": "8px" }}>
              <div className="row between">
                <span className="small muted">Storage</span>
                <span className="small strong">{view.storage.label}</span>
              </div>
              <Meter value={view.storage.percent} label={`${view.storage.label} used`} fillStyle={{ minWidth: "6px" }} />
            </div>
          </div>
        </section>

        <MeSignOut />
      </main>

      <TabBar active="me" />
    </div>
  );
}
