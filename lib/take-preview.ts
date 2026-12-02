/**
 * A video take's moving thumbnail: about three seconds of the take as a looping GIF, made in the browser
 * while the take is recorded (app/components/take-preview-capture.ts) and stored beside the take
 * (app/api/recordings/[id]/preview). This module holds what the browser and the server share, and cuts the
 * GIF's first frame for people who ask for less motion. It imports nothing, so the server stays small.
 */

/** The GIF shows the take from its second second, once the speaker is talking (owner, 2026-12-02)... */
export const PREVIEW_START_MS = 2_000;
/** ...for three seconds. A shorter take gives its last three seconds, or all of it. */
export const PREVIEW_LENGTH_MS = 3_000;
/** Frames a second. */
export const PREVIEW_FPS = 10;
/** The GIF's longer side in pixels; the shorter side follows the camera's framing. */
export const PREVIEW_LONG_SIDE = 400;
/** The largest GIF the server keeps; a three-second preview is a few hundred KB. */
export const MAX_PREVIEW_BYTES = 3 * 1024 * 1024;

/** Where the GIF of a take is served, or its first frame alone with `still`. */
export function previewUrl(recordingId: string, still = false): string {
  return `/api/recordings/${encodeURIComponent(recordingId)}/preview${still ? "?still=1" : ""}`;
}

/** The GIF's size for a camera frame of `width` by `height`: the same shape, never larger than the frame. */
export function previewSize(width: number, height: number): { width: number; height: number } | null {
  if (!(width > 0) || !(height > 0)) return null;
  const scale = Math.min(1, PREVIEW_LONG_SIDE / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

const GIF_HEADERS = ["GIF87a", "GIF89a"];

/** True when the bytes start as a GIF does. */
export function isGif(bytes: Uint8Array): boolean {
  if (bytes.length < 6) return false;
  const header = String.fromCharCode(...bytes.subarray(0, 6));
  return GIF_HEADERS.includes(header);
}

/** The size of the colour table a packed field announces (its top bit says whether there is one). */
function colourTableBytes(packed: number): number {
  return packed & 0x80 ? 3 * (1 << ((packed & 0x07) + 1)) : 0;
}

/** The index just past a run of data sub-blocks starting at `start`, or -1 when the bytes end first. */
function afterSubBlocks(bytes: Uint8Array, start: number): number {
  let at = start;
  while (at < bytes.length) {
    const size = bytes[at];
    if (size === 0) return at + 1;
    at += size + 1;
  }
  return -1;
}

/**
 * The GIF's first frame as a GIF of its own: the header with the screen and its colours, the first image with
 * the control block that comes before it, and the end mark. Blocks are copied, nothing is decoded. Null when
 * the bytes are not a well-formed GIF that holds an image.
 */
export function firstFrameGif(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (bytes.length < 13 || !isGif(bytes)) return null;
  const headEnd = 13 + colourTableBytes(bytes[10]);
  if (headEnd > bytes.length) return null;
  let control: Uint8Array | null = null;
  let at = headEnd;
  while (at < bytes.length) {
    const block = bytes[at];
    if (block === 0x21) {
      // An extension: its label, then data sub-blocks. Only the graphic control before the image is kept.
      if (at + 2 > bytes.length) return null;
      const end = afterSubBlocks(bytes, at + 2);
      if (end < 0) return null;
      if (bytes[at + 1] === 0xf9) control = bytes.subarray(at, end);
      at = end;
    } else if (block === 0x2c) {
      // An image: its descriptor, its own colours if any, the code size, then data sub-blocks.
      if (at + 11 > bytes.length) return null;
      const end = afterSubBlocks(bytes, at + 10 + colourTableBytes(bytes[at + 9]) + 1);
      if (end < 0) return null;
      const image = bytes.subarray(at, end);
      const still = new Uint8Array(headEnd + (control?.length ?? 0) + image.length + 1);
      still.set(bytes.subarray(0, headEnd), 0);
      if (control) still.set(control, headEnd);
      still.set(image, headEnd + (control?.length ?? 0));
      still[still.length - 1] = 0x3b;
      return still;
    } else {
      // The end mark before any image, or a byte no GIF block starts with.
      return null;
    }
  }
  return null;
}
