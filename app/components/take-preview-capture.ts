import { PREVIEW_FPS, PREVIEW_LENGTH_MS, PREVIEW_START_MS, previewSize } from "@/lib/take-preview";
import { encodePreviewGif } from "@/lib/take-preview-encode";

/** A take's GIF preview being made while the take is recorded. */
export type PreviewCapture = {
  /** Stops sampling and encodes the frames kept; null without a frame, or when cancelled meanwhile. */
  finish(): Promise<Blob | null>;
  /** Stops sampling or encoding and lets the frames go (Retake, or leaving the recorder). */
  cancel(): void;
};

const FRAME_MS = 1000 / PREVIEW_FPS;
/** Frames in the GIF: three seconds. */
const KEPT_FRAMES = Math.round(PREVIEW_LENGTH_MS / FRAME_MS);
/** Sampling ends where the GIF's stretch ends, at second 5. */
const LAST_SAMPLE_MS = PREVIEW_START_MS + PREVIEW_LENGTH_MS;
/** HTMLMediaElement.HAVE_CURRENT_DATA: the camera has a picture to draw. */
const HAS_PICTURE = 2;

/**
 * Samples the live camera for the take's GIF (lib/take-preview.ts) from the moment recording starts
 * (`startedAt`, epoch ms): ten frames a second drawn from the camera's own picture, so the GIF matches the take
 * and not the mirrored preview. It keeps the latest three seconds up to second 5: seconds 2 to 5 of a take that
 * long, or the end of a shorter one. `camera` is read at each frame, since the layout can swap the preview.
 */
export function capturePreview(camera: () => HTMLVideoElement | null, startedAt: number): PreviewCapture {
  let frames: Uint8ClampedArray[] = [];
  let size: { width: number; height: number } | null = null;
  let context: CanvasRenderingContext2D | null = null;
  let timer: number | null = null;
  let next = 0;
  let cancelled = false;

  function sample() {
    timer = null;
    const video = camera();
    const shape = video && video.readyState >= HAS_PICTURE ? previewSize(video.videoWidth, video.videoHeight) : null;
    if (video && shape) {
      if (!size || shape.width !== size.width || shape.height !== size.height) {
        // The first picture, or the camera turned with the phone: the frames kept so far no longer fit.
        size = shape;
        frames = [];
        const canvas = document.createElement("canvas");
        canvas.width = shape.width;
        canvas.height = shape.height;
        context = canvas.getContext("2d", { willReadFrequently: true });
        // Averaging the camera's pixels as the picture shrinks also smooths away much of its grain.
        if (context) context.imageSmoothingQuality = "high";
      }
      if (context) {
        context.drawImage(video, 0, 0, shape.width, shape.height);
        frames.push(context.getImageData(0, 0, shape.width, shape.height).data);
        if (frames.length > KEPT_FRAMES) frames.shift();
      }
    }
    next += 1;
    if (next * FRAME_MS < LAST_SAMPLE_MS) schedule();
  }

  function schedule() {
    timer = window.setTimeout(sample, Math.max(0, startedAt + next * FRAME_MS - Date.now()));
  }

  function stop() {
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
  }

  schedule();
  return {
    async finish() {
      stop();
      const kept = frames;
      frames = [];
      if (cancelled || !kept.length || !size) return null;
      // A frame at a time, so the page keeps moving while Review comes in.
      const between = () => new Promise<boolean>((resolve) => window.setTimeout(() => resolve(!cancelled), 0));
      const bytes = await encodePreviewGif(kept, size.width, size.height, between);
      return bytes && !cancelled ? new Blob([bytes], { type: "image/gif" }) : null;
    },
    cancel() {
      cancelled = true;
      stop();
      frames = [];
    },
  };
}
