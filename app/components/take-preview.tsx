import { previewUrl } from "@/lib/take-preview";

/**
 * A video take's GIF preview (lib/take-preview.ts) filling its camera frame, in place of the camera figure.
 * People who ask for reduced motion get its first frame alone, as the rest of the app's motion stands still for
 * them. `fit` covers the frame, or shows the whole picture the way the take's own player does on Day detail.
 */
export function TakePreview({ takeId, fit = "cover" }: { takeId: string; fit?: "cover" | "contain" }) {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={previewUrl(takeId, true)} />
      <img className={fit === "contain" ? "cam-gif is-contain" : "cam-gif"} src={previewUrl(takeId)} alt="" loading="lazy" decoding="async" />
    </picture>
  );
}
