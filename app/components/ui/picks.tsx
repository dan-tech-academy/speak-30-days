"use client";

import { useRef, useState } from "react";
import { CheckIcon } from "./icons";

/**
 * Picks (the kit's `.picks`): several answers at once, each a pill pressed on or off (`aria-pressed`) with the
 * check first, in a group named by the label above it. Other is the last pick: turning it on shows a one-line
 * field under the picks for the person's own words (placeholder "Your own") and moves the cursor into it; turning
 * it off empties the words, and turning it on again brings them back. Render it inside the `.field` that holds it,
 * with any line under the field after it.
 */
export function Picks<K extends string>({
  id,
  name,
  label,
  keys,
  labels,
  picks,
  onPicks,
  other,
  onOther,
  otherLabel,
  otherMax,
  line,
}: {
  /** The label's id is `${id}-label` and the Other field's `${id}-other`. */
  id: string;
  /** The Other field is named `${name}Other`. */
  name: string;
  /** The question or label above the picks, which names the group. */
  label: string;
  /** The picks, in the order shown. */
  keys: readonly K[];
  /** The words of each pick. */
  labels: Record<K, string>;
  /** The keys that are on. */
  picks: readonly K[];
  /** Called after a press with the keys that are on, in the order shown. */
  onPicks: (picks: K[]) => void;
  /** The person's own words. Other is on while there are some, and from a press on it until a press off. */
  other: string;
  /** Called with the Other field's words as they are typed: empty when Other is turned off. */
  onOther: (other: string) => void;
  /** The Other field's accessible name, such as "Your own audience". */
  otherLabel: string;
  /** The most characters the Other field takes. */
  otherMax: number;
  /** The line under the field, if one shows: its id, and whether it is about the picks or the Other field's words. */
  line?: { id: string; about: "picks" | "other" };
}) {
  // Other pressed on, or written in: it stays on then, even once its words are all deleted.
  const [opened, setOpened] = useState(false);
  // The words Other held when it was turned off.
  const kept = useRef("");
  // Set by a press that turns Other on, so its field takes the cursor once it shows.
  const focusOther = useRef(false);
  const otherOn = opened || other !== "";

  function toggle(key: K) {
    const on = picks.includes(key);
    onPicks(keys.filter((item) => (item === key ? !on : picks.includes(item))));
  }

  function toggleOther() {
    if (otherOn) {
      kept.current = other;
      setOpened(false);
      onOther("");
      return;
    }
    focusOther.current = true;
    setOpened(true);
    if (kept.current) onOther(kept.current);
  }

  const labelId = `${id}-label`;
  const aboutOther = line?.about === "other";

  return (
    <>
      <p className="field-label" id={labelId}>{label}</p>
      <div className="picks" role="group" aria-labelledby={labelId} aria-describedby={line && !aboutOther ? line.id : undefined}>
        {keys.map((key) => {
          const on = picks.includes(key);
          return (
            <button key={key} className={on ? "pick is-on" : "pick"} type="button" aria-pressed={on} onClick={() => toggle(key)}>
              <CheckIcon className="is-s" />
              {labels[key]}
            </button>
          );
        })}
        <button className={otherOn ? "pick is-on" : "pick"} type="button" aria-pressed={otherOn} onClick={toggleOther}>
          <CheckIcon className="is-s" />
          Other
        </button>
      </div>
      {otherOn && (
        <input
          ref={(element) => {
            if (!element || !focusOther.current) return;
            focusOther.current = false;
            element.focus();
          }}
          className="input"
          id={`${id}-other`}
          name={`${name}Other`}
          type="text"
          maxLength={otherMax}
          placeholder="Your own"
          aria-label={otherLabel}
          aria-invalid={aboutOther || undefined}
          aria-describedby={aboutOther ? line.id : undefined}
          value={other}
          onChange={(event) => {
            setOpened(true);
            onOther(event.target.value);
          }}
        />
      )}
    </>
  );
}
