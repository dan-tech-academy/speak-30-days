// Types for the parts of gifenc (https://github.com/mattdesl/gifenc) the take previews use; the package ships none.
declare module "gifenc" {
  export type Color = [number, number, number] | [number, number, number, number];
  export type Palette = Color[];
  export type ColorFormat = "rgb565" | "rgb444" | "rgba4444";

  export type FrameOptions = {
    /** Required on the first frame: it becomes the global colour table. Later frames with one carry it locally. */
    palette?: Palette;
    /** Milliseconds, stored in hundredths of a second. */
    delay?: number;
    /** -1 plays once, 0 loops forever, more loops that many extra times; written with the first frame. */
    repeat?: number;
    transparent?: boolean;
    transparentIndex?: number;
    /** The GIF disposal method; -1 lets gifenc choose (2 with transparency, otherwise 0). */
    dispose?: number;
    colorDepth?: number;
  };

  export type Encoder = {
    writeFrame(index: Uint8Array, width: number, height: number, options?: FrameOptions): void;
    finish(): void;
    bytes(): Uint8Array<ArrayBuffer>;
    bytesView(): Uint8Array<ArrayBuffer>;
    reset(): void;
  };

  export function GIFEncoder(options?: { initialCapacity?: number; auto?: boolean }): Encoder;
  export function quantize(
    rgba: Uint8Array | Uint8ClampedArray,
    maxColors: number,
    options?: { format?: ColorFormat; oneBitAlpha?: boolean | number; clearAlpha?: boolean; clearAlphaThreshold?: number; clearAlphaColor?: number },
  ): Palette;
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: Palette, format?: ColorFormat): Uint8Array;
}
