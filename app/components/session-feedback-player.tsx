import { useSyncExternalStore, type CSSProperties } from "react";
import type { LabelledMark } from "@/lib/feedback-view";
import type { TakeView } from "@/lib/journeys";
import { formatDuration } from "@/lib/format";
import { percentOf } from "@/lib/session-format";
import { previewUrl } from "@/lib/take-preview";
import { PlayIcon } from "./ui/icons";
import type { useTakePlayer } from "./session-player";

/** The take's player on the Feedback step: Listen back, while the analysis is written and after. */
export type Player = ReturnType<typeof useTakePlayer>;

/** The take's video or audio fills the player frame; tapping a playing video pauses it. */
const TAKE_VIDEO: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" };

const LESS_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(onChange: () => void) {
  const query = window.matchMedia(LESS_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True when the person asks for reduced motion; null while the server renders (it cannot know). */
function useLessMotion(): boolean | null {
  return useSyncExternalStore(subscribeToMotion, () => window.matchMedia(LESS_MOTION).matches, () => null);
}

/**
 * The take's video or audio, under the play button of the player frame. Until it plays, a video shows its GIF
 * preview when it has one, or the GIF's first frame alone for reduced motion.
 */
export function TakeMedia({ view, player }: { view: TakeView; player: Player }) {
  const src = `/api/recordings/${view.take.id}/media`;
  const still = useLessMotion();
  // No poster until the browser has said which one it wants, so the moving one never starts for nothing.
  const poster = view.take.has_preview && still !== null ? previewUrl(view.take.id, still) : undefined;
  return view.take.kind === "video"
    ? <video {...player.mediaProps} src={src} poster={poster} preload="metadata" playsInline style={TAKE_VIDEO} onClick={player.toggle} />
    : <audio {...player.mediaProps} src={src} preload="metadata" />;
}

export function PlayButton({ player }: { player: Player }) {
  if (player.playing) return null;
  return (
    <button className="over playbtn" type="button" style={{ left: "50%", top: "50%", margin: "-32px 0 0 -32px" }} aria-label="Play the take" onClick={player.toggle}>
      <PlayIcon className="is-l" />
    </button>
  );
}

/**
 * The take's timeline: its fillers and long pauses at their place once the analysis is in (none
 * before), and how far the take has played. Each mark carries its place as a share of the take (`--x`),
 * so it lands as the motion layer's scan passes it.
 */
export function Timeline({ durationMs, marks, label, positionMs, pauseMinWidth }: {
  durationMs: number;
  marks: readonly LabelledMark[];
  label: string;
  positionMs: number;
  pauseMinWidth?: string;
}) {
  return (
    <div className="tl" role="img" aria-label={label}>
      <span className="tl-track"></span>
      {positionMs > 0 && <span className="tl-played" style={{ width: percentOf(positionMs, durationMs) }}></span>}
      {marks.map((mark, index) => {
        const at = durationMs > 0 ? Math.min(1, Math.max(0, mark.start_ms / durationMs)) : 0;
        return mark.kind === "filler"
          ? <span key={index} className="mk-filler" style={{ left: percentOf(mark.start_ms, durationMs), "--x": at }}></span>
          : <span key={index} className="mk-pause" style={{ left: percentOf(mark.start_ms, durationMs), "--x": at, width: percentOf(mark.duration_ms, durationMs), ...(pauseMinWidth ? { minWidth: pauseMinWidth } : null) }}></span>;
      })}
    </div>
  );
}

/** The start, middle and end of the timeline. */
export function Ticks({ durationMs }: { durationMs: number }) {
  return (
    <div className="row between">
      <span className="timecode faint" style={{ fontSize: "12px" }}>{formatDuration(0)}</span>
      <span className="timecode faint" style={{ fontSize: "12px" }}>{formatDuration(durationMs / 2)}</span>
      <span className="timecode faint" style={{ fontSize: "12px" }}>{formatDuration(durationMs)}</span>
    </div>
  );
}
