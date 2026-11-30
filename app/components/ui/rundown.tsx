/** The four steps of a daily session. */
export const SESSION_STEPS = ["Prep", "Record", "Review", "Feedback"] as const;

/**
 * The step list under a session or setup bar. Steps before `current` are done, `current` is the
 * step in progress; `current` equal to the number of steps marks every step done. Journey setup takes
 * its steps from `setupBar` (lib/onboarding-flow.ts): three for the first journey, two for a later one.
 */
export function Rundown({ steps, current, label }: { steps: readonly string[]; current: number; label: string }) {
  // The kit lays the list out in four columns; any other count sets its own, as the setup artboards do
  // for three steps and a later journey's for two.
  const style = steps.length === 4 ? undefined : { gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` };
  return (
    <ol className="rundown" style={style} aria-label={label}>
      {steps.map((step, index) => {
        if (index < current) return <li key={step} className="is-done">{step}</li>;
        if (index === current) return <li key={step} className="is-now" aria-current="step">{step}</li>;
        return <li key={step}>{step}</li>;
      })}
    </ol>
  );
}
