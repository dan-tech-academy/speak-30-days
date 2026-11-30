"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { afterFeedbackCheck, afterFeedbackRequest, feedbackWritingPercent } from "./session-feedback-state";

/** The analysis state the server rendered the step with. */
type ServerStatus = "none" | "processing" | "failed" | "ready";

/** How often the step asks whether the analysis is done. */
const POLL_MS = 4000;
const TICK_MS = 1000;

export type FeedbackProgress = {
  /** "writing" while the analysis is asked for or runs; "failed" once it stopped without a result. */
  phase: "writing" | "failed";
  /** Whole seconds the analysis has run, for the counting clock. */
  seconds: number;
  /** The estimated share written, 0 to 92. */
  percent: number;
  /** "Try again", after a failure only: asks for the analysis again. */
  retry: () => void;
};

/** The route's JSON answer, or null; reading it also ends the request. */
async function readBody(response: Response): Promise<unknown> {
  return response.json().catch(() => null);
}

/**
 * The analysis of a take while it is not ready: a take without one asks for it once per visit, the
 * step checks every 4 seconds while it is written, and the page is drawn again from the server once
 * it is in; while the take plays (`watching`), that waits until it is paused or ends, so the
 * playback is not cut. A failure stays until the person presses "Try again" (no automatic retry, as
 * the owner decided).
 */
export function useFeedbackProgress(takeId: string, serverStatus: ServerStatus, watching: boolean): FeedbackProgress {
  const router = useRouter();
  const url = `/api/recordings/${encodeURIComponent(takeId)}/feedback`;
  const settled = serverStatus === "ready";
  const [phase, setPhase] = useState<"writing" | "failed">(serverStatus === "failed" ? "failed" : "writing");
  // When the analysis began, in this browser's clock; unknown until it is asked for or reported.
  const [startedAt, setStartedAt] = useState<number | null>(null);
  // The clock's current time; unknown while the server renders, so both sides draw 00:00 first.
  const [now, setNow] = useState<number | null>(null);
  // Answers saying the analysis is in; each draws the page again once the take is not playing.
  const [arrivals, setArrivals] = useState(0);
  const mountedRef = useRef(false);
  const postingRef = useRef(false);
  const requestedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (arrivals > 0 && !watching && !settled) router.refresh();
  }, [arrivals, watching, settled, router]);

  const check = useCallback(async () => {
    try {
      const response = await fetch(url);
      const outcome = afterFeedbackCheck(response.status, await readBody(response));
      if (!mountedRef.current) return;
      if (outcome.kind === "ready") {
        setArrivals((count) => count + 1);
      } else if (outcome.kind === "gone") {
        router.refresh();
      } else if (outcome.kind === "running") {
        // An analysis this page did not ask for: the clock counts from when the server began it.
        const begun = outcome.startedAt;
        if (begun !== null) setStartedAt((current) => current ?? begun);
      } else if (outcome.kind === "stopped" && !postingRef.current) {
        // Failed, or refused before it began: nothing runs for this take any more. While this page's
        // own request runs, the row may still show the attempt before it.
        setPhase("failed");
      }
    } catch {
      // Offline for a moment: the next check asks again.
    }
  }, [url, router]);

  const request = useCallback(async () => {
    // One request at a time: a quick second press of "Try again" sends nothing more.
    if (postingRef.current) return;
    postingRef.current = true;
    setPhase("writing");
    setStartedAt(Date.now());
    setNow(Date.now());
    try {
      const response = await fetch(url, { method: "POST" });
      const outcome = afterFeedbackRequest(response.status, await readBody(response));
      postingRef.current = false;
      if (!mountedRef.current) return;
      if (outcome === "ready") {
        setArrivals((count) => count + 1);
      } else if (outcome === "follow") {
        // Another request is writing it (an earlier visit, a second tab): follow that one.
        setStartedAt(null);
        void check();
      } else {
        setPhase("failed");
        if (outcome === "redirect") router.refresh();
      }
    } catch {
      // The connection dropped while the analysis ran; the checks tell whether it still finishes.
      postingRef.current = false;
      if (mountedRef.current) void check();
    }
  }, [url, router, check]);

  // A take without an analysis gets one, as the step after saving always did.
  useEffect(() => {
    if (serverStatus !== "none" || requestedRef.current) return;
    requestedRef.current = true;
    void request();
  }, [serverStatus, request]);

  // An analysis already running when the page opened: ask at once since when.
  useEffect(() => {
    if (serverStatus === "processing") void check();
  }, [serverStatus, check]);

  // While it is written, check every 4 seconds until it is in or has failed.
  useEffect(() => {
    if (settled || phase !== "writing") return undefined;
    const timer = window.setInterval(() => {
      void check();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [settled, phase, check]);

  // The counting clock.
  useEffect(() => {
    if (settled || phase !== "writing") return undefined;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [settled, phase]);

  const retry = useCallback(() => {
    void request();
  }, [request]);

  const seconds = startedAt === null || now === null ? 0 : Math.floor(Math.max(0, now - startedAt) / 1000);
  return { phase, seconds, percent: feedbackWritingPercent(seconds), retry };
}
