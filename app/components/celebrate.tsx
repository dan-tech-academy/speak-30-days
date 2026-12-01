"use client";

import { useEffect, useState } from "react";
import { prefersReducedMotion } from "./motion";

/** The app's own colours: accent, good, the two data marks, ink and a warm yellow. */
const COLORS = ["#0071E3", "#34C759", "#E8590C", "#5E5CE6", "#1D1D1F", "#FFCC00"];
/** Pieces of a burst: a day done or a paid order; a finished journey asks for more. */
const PIECES = 40;

type Piece = { x: number; up: number; down: number; r: number; d: number; t: number; w: number; h: number; c: string };

/**
 * A short burst of confetti for a finished journey, a paid order or a day done: it rises from the middle of
 * the window, spreads and falls away in under three seconds, once per visit, and not at all with reduced
 * motion. It takes no clicks.
 */
export function Celebrate({ pieces: count = PIECES }: { pieces?: number }) {
  const [pieces, setPieces] = useState<Piece[] | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    setPieces(Array.from({ length: count }, (_, index) => ({
      x: (Math.random() * 2 - 1) * 44,
      up: 18 + Math.random() * 26,
      down: 55 + Math.random() * 35,
      r: (Math.random() * 2 - 1) * 720,
      d: Math.random() * 0.25,
      t: 1.9 + Math.random() * 0.9,
      w: 6 + Math.random() * 4,
      h: 9 + Math.random() * 6,
      c: COLORS[index % COLORS.length],
    })));
    const timer = window.setTimeout(() => setPieces(null), 3600);
    return () => window.clearTimeout(timer);
  }, []);

  if (!pieces) return null;
  return (
    <div className="m-confetti" aria-hidden="true">
      {pieces.map((piece, index) => (
        <i
          key={index}
          style={{
            "--x": `${piece.x.toFixed(1)}vw`,
            "--up": `${piece.up.toFixed(1)}vh`,
            "--down": `${piece.down.toFixed(1)}vh`,
            "--r": `${piece.r.toFixed(0)}deg`,
            "--d": `${piece.d.toFixed(2)}s`,
            "--t": `${piece.t.toFixed(2)}s`,
            "--w": `${piece.w.toFixed(1)}px`,
            "--h": `${piece.h.toFixed(1)}px`,
            "--c": piece.c,
          }}
        ></i>
      ))}
    </div>
  );
}
