"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "./confirm-dialog";
import { ChevronDownIcon, DownloadIcon, PlayIcon } from "./ui/icons";
import { CamFigure } from "./journeys-cam";

/** One take of a day, with its text formatted on the server in the person's time zone. */
export type DayTakeItem = {
  id: string;
  /** The take's number within its day ("Take 2"). */
  number: number;
  kind: "audio" | "video";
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

const mediaUrl = (id: string) => `/api/recordings/${encodeURIComponent(id)}/media`;

/** Saves the take's file; the route answers with an attachment, so the page stays where it is. */
function download(id: string) {
  const link = document.createElement("a");
  link.href = `${mediaUrl(id)}?download=1`;
  link.download = "";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * The takes of a day, newest first: one take is open with its player, figures, coach note and
 * actions; the others are rows that open in its place.
 */
export function DayTakes({ heading, takes, journeyHref }: { heading: string; takes: DayTakeItem[]; journeyHref: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [openId, setOpenId] = useState<string | null>(takes[0]?.id ?? null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // After a delete the open take may be gone; the newest take opens in its place.
  const shownId = takes.some((take) => take.id === openId) ? openId : (takes[0]?.id ?? null);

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
    try {
      const response = await fetch(`/api/recordings/${encodeURIComponent(take.id)}`, { method: "DELETE" });
      // A take that is already gone counts as deleted; any other failure leaves the take in place.
      if (!response.ok && response.status !== 404) return;
      if (playingId === take.id) setPlayingId(null);
      // The last take of the day leaves for the journey; otherwise the day reloads without it.
      if (takes.length === 1) router.replace(journeyHref);
      else router.refresh();
    } catch {
      // Offline or interrupted: the take stays and can be deleted again.
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="stack" style={{ "--gap": "10px" }} aria-labelledby="takes-title">
      <h2 id="takes-title" className="title" style={{ padding: "0 4px" }}>{heading}</h2>

      {takes.map((take) => take.id === shownId ? (
        <article key={take.id} className="card stack" style={{ "--gap": "14px", padding: "10px 10px 12px" }} aria-label={`Take ${take.number}`}>
          <div className="cam" style={{ aspectRatio: "16 / 10", borderRadius: "14px" }}>
            {playingId === take.id && take.kind === "video" ? (
              // The browser's own controls play the take, as the previous player did.
              <video
                src={mediaUrl(take.id)}
                controls
                autoPlay
                playsInline
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }}
              />
            ) : (
              <>
                <CamFigure fit="meet" />
                {playingId === take.id ? (
                  <audio
                    src={mediaUrl(take.id)}
                    controls
                    autoPlay
                    style={{ position: "absolute", left: "10px", right: "10px", bottom: "10px", width: "calc(100% - 20px)" }}
                  />
                ) : (
                  <button
                    className="playbtn over"
                    type="button"
                    aria-label={`Play take ${take.number}`}
                    style={{ left: "10px", bottom: "10px", width: "44px", height: "44px" }}
                    onClick={() => setPlayingId(take.id)}
                  >
                    <PlayIcon />
                  </button>
                )}
              </>
            )}
          </div>
          <div className="stack" style={{ "--gap": "12px", padding: "0 6px" }}>
            <p className="row is-base wrap" style={{ "--gap": "12px" }}>
              <span className="dd-name">{`Take ${take.number}`}</span>
              <span className="small muted dd-time">{take.length}</span>
              <span className="small muted dd-time">{take.recordedAt}</span>
            </p>
            {take.chips && (
              <div className="row wrap" style={{ "--gap": "6px" }}>
                {take.chips.map((chip) => <span key={chip} className="chip">{chip}</span>)}
              </div>
            )}
            {take.coach && <p className="card is-inset strong" style={{ padding: "12px 14px" }}>{take.coach}</p>}
            <div className="row dd-acts" style={{ "--gap": "4px" }}>
              <Link className="btn btn-line btn-sm" href={take.feedbackHref}>See feedback</Link>
              <button className="btn btn-quiet btn-sm" type="button" onClick={() => download(take.id)}>
                <DownloadIcon className="is-s" />Download
              </button>
              <button
                className="btn btn-quiet btn-sm"
                type="button"
                style={{ marginLeft: "auto", color: "var(--ink-2)" }}
                disabled={deletingId === take.id}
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
          onClick={() => {
            setOpenId(take.id);
            setPlayingId(null);
          }}
        >
          <span className="cam" style={{ width: "52px", height: "64px", flex: "0 0 auto", borderRadius: "14px" }}>
            <CamFigure fit="slice" />
          </span>
          <span className="row is-base grow" style={{ "--gap": "12px" }}>
            <span className="dd-name">{`Take ${take.number}`}</span>
            <span className="small muted dd-time">{take.length}</span>
          </span>
          <ChevronDownIcon className="faint" />
        </button>
      ))}
    </section>
  );
}
