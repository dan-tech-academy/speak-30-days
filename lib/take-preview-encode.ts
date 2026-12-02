/**
 * Encodes a take's preview frames as a looping GIF (lib/take-preview.ts). It runs in the browser right after a
 * take is recorded; gifenc keeps it to a few milliseconds a frame.
 */
import { GIFEncoder, applyPalette, quantize, type Palette } from "gifenc";
import { PREVIEW_FPS } from "./take-preview";

/**
 * How far a pixel's colour must move, summed over red, green and blue, before a later frame draws it again.
 * Below it is the camera's grain, which would otherwise make a still background shimmer and cost bytes.
 */
const REDRAW_THRESHOLD = 24;

/** The GIF disposal method that leaves a frame in place, so the next frame's transparent pixels show it. */
const KEEP = 1;

/** The frame on a buffer of its own: gifenc reads a frame through its whole underlying buffer. */
function own(frame: Uint8ClampedArray): Uint8ClampedArray {
  return frame.byteOffset === 0 && frame.buffer.byteLength === frame.byteLength ? frame : frame.slice();
}

/** The frames one after another, on a buffer of their own. */
function joined(frames: readonly Uint8ClampedArray[]): Uint8ClampedArray {
  const all = new Uint8ClampedArray(frames.reduce((total, frame) => total + frame.length, 0));
  let at = 0;
  for (const frame of frames) {
    all.set(frame, at);
    at += frame.length;
  }
  return all;
}

/**
 * Encodes RGBA frames of `width` by `height` (each as canvas getImageData gives it) as a GIF that loops
 * forever at PREVIEW_FPS. Every frame shares one palette, taken from the first, middle and last frames, and a
 * frame after the first draws only the pixels that visibly changed: the rest stay transparent over the frame
 * before, so a still background stays still and costs almost nothing. `pause` runs between frames, so the
 * browser can keep its page moving; when it resolves false the encoding stops and gives null.
 */
export async function encodePreviewGif(
  frames: readonly Uint8ClampedArray[],
  width: number,
  height: number,
  pause: () => Promise<boolean> = async () => true,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const pixels = width * height;
  if (!frames.length || !(pixels > 0) || frames.some((frame) => frame.length !== pixels * 4)) {
    throw new Error("Preview frames must be RGBA images of the given size");
  }
  const samples = [...new Set([0, frames.length >> 1, frames.length - 1])].map((at) => frames[at]);
  // One slot is kept for "unchanged", so the colours stop at 255.
  const colours = quantize(joined(samples), 255);
  const transparentIndex = colours.length;
  const palette: Palette = [...colours, [0, 0, 0]];
  const frameMs = 1000 / PREVIEW_FPS;

  const encoder = GIFEncoder();
  // What each pixel shows (a palette index) and the camera colour it was last drawn from.
  const shown = new Uint8Array(pixels);
  const drawnFrom = new Uint8ClampedArray(frames[0]);
  for (let number = 0; number < frames.length; number += 1) {
    if (number > 0 && !(await pause())) return null;
    const frame = own(frames[number]);
    const index = applyPalette(frame, colours);
    if (number === 0) {
      shown.set(index);
      encoder.writeFrame(index, width, height, { palette, delay: frameMs, repeat: 0, dispose: KEEP });
      continue;
    }
    for (let pixel = 0, at = 0; pixel < pixels; pixel += 1, at += 4) {
      const moved = Math.abs(frame[at] - drawnFrom[at]) + Math.abs(frame[at + 1] - drawnFrom[at + 1]) + Math.abs(frame[at + 2] - drawnFrom[at + 2]);
      if (moved < REDRAW_THRESHOLD || index[pixel] === shown[pixel]) {
        index[pixel] = transparentIndex;
        continue;
      }
      shown[pixel] = index[pixel];
      drawnFrom[at] = frame[at];
      drawnFrom[at + 1] = frame[at + 1];
      drawnFrom[at + 2] = frame[at + 2];
    }
    encoder.writeFrame(index, width, height, { delay: frameMs, transparent: true, transparentIndex, dispose: KEEP });
  }
  encoder.finish();
  return encoder.bytes();
}
