"use client";

import Link from "./ui/link";
import { useCallback, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "./confirm-dialog";
import { ChevronDownIcon, DownloadIcon, PlayIcon } from "./ui/icons";
import { collapseAway, countUpWithin } from "./motion";
import { CamFigure } from "./journeys-cam";
import { TakePreview } from "./take-preview";
import { RevealText } from "./reveal-text";
import { CleanupControl, CleanupError, useCleanedCopy } from "./journeys-day-cleanup";

/** One take of a day, with its text formatted on the server in the person's time zone. */
export type DayTakeItem = {
  id: string;
  /** The take's number within its day ("Take 2"). */
  number: number;
  kind: "audio" | "video";
  /** The take has a GIF preview, shown in place of the camera figure. */
  preview: boolean;
  /** "01:31". */
  length: string;
  /** "Nov 28, 8:14 PM". */
  recordedAt: string;
  /** "152 wpm", "3 fillers", "96% on script" once the take is analysed. */
  chips: string[] | null;
  /** "Coach: hold a full beat after your opening line." */
  coach: string | null;
  feedbackHref: string;
};

/** The open take's measures on DayDetail (phone) and DeskDayDetail (large screen). */
type Layout = {
  article: { className: string; style: CSSProperties };
  cam: CSSProperties;
  /** The play button sits this far from the picture's bottom-left corner, the clean-up from its top-right. */
  inset: string;
  playSize: string;
  body: CSSProperties;
};

const LAYOUTS: Record<"phone" | "desk", Layout> = {
  phone: {
    article: { className: "card stack", style: { "--gap": "14px", padding: "10px 10px 12px" } },
    cam: { aspectRatio: "16 / 10", borderRadius: "14px" },
    inset: "10px",
    playSize: "44px",
    body: { "--gap": "12px", padding: "0 6px" },
  },
  desk: {
    article: { className: "card stack ddd-take", style: { "--gap": "16px" } },
    cam: { aspectRatio: "16 / 9", borderRadius: "18px" },
    inset: "14px",
    playSize: "52px",
    body: { "--gap": "12px", padding: "0 8px" },
  },
};

const mediaUrl = (id: string, cleaned: boolean) => `/api/recordings/${encodeURIComponent(id)}/media${cleaned ? "?version=cleaned" : ""}`;

/**
 * A chip's figure ("152 wpm", "3 fillers", "96% on script"): its number counts up as the chip pops in (m-count).
 * One span keeps the chip's gap out of the words.
 */
function ChipText({ text }: { text: string }) {
  const [, value, rest] = /^(\d+(?:\.\d+)?%?)(\D*)$/.exec(text) ?? [];
  if (!value) return text;
  return <span><span className="m-count">{value}</span>{rest}</span>;
}

/** Saves the take's file; the route answers with an attachment, so the page stays where it is. */
function download(id: string, cleaned: boolean) {
  const link = document.createElement("a");
  link.href = `/api/recordings/${encodeURIComponent(id)}/media?download=1${cleaned ? "&version=cleaned" : ""}`;
  link.download = "";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * Folds away the take in every layout that draws it (`data-take-id`), all together, before the day loads
 * again without it. A layout the window hides has nothing to fold.
 */
function foldAway(takeId: string): Promise<void> {
  const items = document.querySelectorAll(`[data-take-id="${CSS.escape(takeId)}"]`);
  return Promise.all(Array.from(items, (item) => collapseAway(item))).then(() => undefined);
}

/**
 * The takes of a day, newest first: one take is open with its player, figures, coach note and
 * actions; the others are rows that open in its place. `layout` picks the phone or large-screen
 * measures; `headingId` keeps the ids of the two layouts apart.
 */
export function DayTakes({ layout, heading, headingId, takes, journeyHref }: {
  layout: "phone" | "desk";
  heading: string;
  headingId: string;
  takes: DayTakeItem[];
  journeyHref: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [openId, setOpenId] = useState<string | null>(takes[0]?.id ?? null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // After a delete the open take may be gone; the newest take opens in its place.
  const shownId = takes.some((take) => take.id === openId) ? openId : (takes[0]?.id ?? null);
  const cleaned = useCleanedCopy(shownId);
  const measures = LAYOUTS[layout];
  // The open take's figures count up whenever a take opens, a take opened from its row included.
  const countUp = useCallback((article: HTMLElement | null) => (article ? countUpWithin(article) : undefined), []);

  async function remove(take: DayTakeItem) {
    if (deletingId) return;
    const accepted = await confirm({
      title: "Delete this take?",
      message: "The take and its AI feedback are deleted permanently to free storage. The practice day stays completed.",
      confirmLabel: "Delete",
      cancelLabel: "Cancel",
      tone: "danger",
    });
    if (!accepted) return;
    setDeletingId(take.id);
    // Leaving for the journey keeps the delete busy until that page is in.
    let leaving = false;
    try {
      const response = await fetch(`/api/recordings/${encodeURIComponent(take.id)}`, { method: "DELETE" });
      await response.body?.cancel();
      // A take that is already gone counts as deleted; any other failure leaves the take in place.
      if (!response.ok && response.status !== 404) return;
      if (playingId === take.id) setPlayingId(null);
      await foldAway(take.id);
      // The last take of the day leaves for the journey; otherwise the day reloads without it.
      leaving = takes.length === 1;
      if (leaving) router.replace(journeyHref);
      else router.refresh();
    } catch {
      // Offline or interrupted: the take stays and can be deleted again.
    } finally {
      if (!leaving) setDeletingId(null);
    }
  }

  return (
    <section className="stack" style={{ "--gap": "10px" }} aria-labelledby={headingId}>
      <h2 id={headingId} className="title" style={{ padding: "0 4px" }}>{heading}</h2>

      {takes.map((take) => take.id === shownId ? (
        <article key={take.id} ref={countUp} className={measures.article.className} style={measures.article.style} aria-label={`Take ${take.number}`} data-take-id={take.id}>
          {/* Above the picture, whose top corner holds "Clean up": the failure sits right above the retry. */}
          <CleanupError takeId={take.id} />
          <div className="cam" style={measures.cam}>
            {playingId === take.id && take.kind === "video" ? (
              // The browser's own controls play the take, as the previous player did.
              <video
                key={mediaUrl(take.id, cleaned)}
                className="m-show"
                src={mediaUrl(take.id, cleaned)}
                controls
                autoPlay
                playsInline
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }}
              />
            ) : (
              <>
                {/* The whole picture, as the take's player shows it once Play is pressed. */}
                {take.preview ? <TakePreview takeId={take.id} fit="contain" /> : <CamFigure fit="meet" />}
                {playingId === take.id ? (
                  <audio
                    key={mediaUrl(take.id, cleaned)}
                    className="m-show"
                    src={mediaUrl(take.id, cleaned)}
                    controls
                    autoPlay
                    style={{ position: "absolute", left: "10px", right: "10px", bottom: "10px", width: "calc(100% - 20px)" }}
                  />
                ) : (
                  <button
                    className="playbtn over"
                    type="button"
                    aria-label={`Play take ${take.number}`}
                    style={{ left: measures.inset, bottom: measures.inset, width: measures.playSize, height: measures.playSize }}
                    onClick={() => setPlayingId(take.id)}
                  >
                    <PlayIcon />
                  </button>
                )}
              </>
            )}
            <CleanupControl takeId={take.id} takeNumber={take.number} inset={measures.inset} />
          </div>
          <div className="stack" style={measures.body}>
            <p className="row is-base wrap" style={{ "--gap": "12px" }}>
              <span className="dd-name">{`Take ${take.number}`}</span>
              <span className="small muted dd-time m-count">{take.length}</span>
              <span className="small muted dd-time">{take.recordedAt}</span>
            </p>
            {take.chips && (
              <div className="row wrap" style={{ "--gap": "6px" }}>
                {take.chips.map((chip) => <span key={chip} className="chip"><ChipText text={chip} /></span>)}
              </div>
            )}
            {take.coach && <p className="card is-inset strong" style={{ padding: "12px 14px" }}><RevealText text={take.coach} /></p>}
            <div className="row dd-acts" style={{ "--gap": "4px" }}>
              <Link className="btn btn-line btn-sm" href={take.feedbackHref}>See feedback</Link>
              <button
                className="btn btn-quiet btn-sm"
                type="button"
                onClick={(event) => {
                  // The arrow nudges into its tray, as the file leaves without the page moving.
                  const button = event.currentTarget;
                  button.dataset.downloading = "";
                  window.setTimeout(() => delete button.dataset.downloading, 700);
                  download(take.id, cleaned);
                }}
              >
                <DownloadIcon className="is-s" />Download
              </button>
              <button
                className="btn btn-quiet btn-sm"
                type="button"
                style={{ marginLeft: "auto", color: "var(--ink-2)" }}
                disabled={deletingId === take.id}
                aria-busy={deletingId === take.id || undefined}
                onClick={() => void remove(take)}
              >
                Delete
              </button>
            </div>
          </div>
        </article>
      ) : (
        <button
          key={take.id}
          className="dd-take"
          type="button"
          aria-expanded="false"
          aria-label={`Open take ${take.number}`}
          data-take-id={take.id}
          onClick={() => {
            setOpenId(take.id);
            setPlayingId(null);
          }}
        >
          <span className="cam" style={{ width: "52px", height: "64px", flex: "0 0 auto", borderRadius: "14px" }}>
            {take.preview ? <TakePreview takeId={take.id} /> : <CamFigure fit="slice" />}
          </span>
          <span className="row is-base grow" style={{ "--gap": "12px" }}>
            <span className="dd-name">{`Take ${take.number}`}</span>
            <span className="small muted dd-time m-count">{take.length}</span>
          </span>
          <ChevronDownIcon className="faint" />
        </button>
      ))}
    </section>
  );
}
