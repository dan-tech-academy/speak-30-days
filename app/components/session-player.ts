"use client";

import { useCallback, useRef, useState, type SyntheticEvent } from "react";

/**
 * Plays, pauses and seeks one take's video or audio element and follows its position, for the
 * Review and Feedback players. Spread `mediaProps` on the element.
 */
export function useTakePlayer() {
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);

  const attach = useCallback((element: HTMLMediaElement | null) => {
    mediaRef.current = element;
  }, []);

  const play = useCallback((media: HTMLMediaElement) => {
    // A take that cannot load (no file, an unsupported format) simply stays paused.
    void media.play().catch(() => setPlaying(false));
  }, []);

  const toggle = useCallback(() => {
    const media = mediaRef.current;
    if (!media) return;
    if (media.paused) play(media);
    else media.pause();
  }, [play]);

  const seek = useCallback((ms: number, andPlay = false) => {
    const media = mediaRef.current;
    if (!media) return;
    const at = Math.max(0, ms);
    media.currentTime = at / 1000;
    setPositionMs(at);
    if (andPlay && media.paused) play(media);
  }, [play]);

  const mediaProps = {
    ref: attach,
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onTimeUpdate: (event: SyntheticEvent<HTMLMediaElement>) => setPositionMs(event.currentTarget.currentTime * 1000),
  };

  return { playing, positionMs, toggle, seek, mediaProps };
}
