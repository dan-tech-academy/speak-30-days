import { describe, expect, it } from "vitest";
import { firstFrameGif, isGif, previewSize, previewUrl } from "./take-preview";
import { encodePreviewGif } from "./take-preview-encode";

const W = 40;
const H = 30;

/** A frame of one colour with a square of another at `x`. */
function frame(x: number, square: [number, number, number] = [220, 40, 40]): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y += 1) {
    for (let column = 0; column < W; column += 1) {
      const at = (y * W + column) * 4;
      const inSquare = column >= x && column < x + 8 && y >= 10 && y < 18;
      rgba.set(inSquare ? square : [90, 120, 150], at);
      rgba[at + 3] = 255;
    }
  }
  return rgba;
}

/** A frame where every pixel differs from its neighbours' and from the same pixel in the other frames. */
function noise(seed: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(W * H * 4);
  let state = seed;
  for (let at = 0; at < rgba.length; at += 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    rgba[at] = at % 4 === 3 ? 255 : state >>> 24;
  }
  return rgba;
}

/** A flat frame with strong camera grain: every channel of every pixel off by up to 12 either way. */
function grainy(seed: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(W * H * 4);
  let state = seed;
  for (let at = 0; at < rgba.length; at += 4) {
    for (let channel = 0; channel < 3; channel += 1) {
      state = (state * 1664525 + 1013904223) >>> 0;
      rgba[at + channel] = 120 + channel * 10 + ((state >>> 24) % 25) - 12;
    }
    rgba[at + 3] = 255;
  }
  return rgba;
}

type Block =
  | { kind: "loop" }
  | { kind: "control"; disposal: number; transparent: boolean; delay: number }
  | { kind: "image"; width: number; height: number };

/** Walks a GIF's blocks, as a decoder does before reading any pixel. */
function blocks(bytes: Uint8Array): { width: number; height: number; blocks: Block[]; trailer: boolean } {
  const table = (packed: number) => (packed & 0x80 ? 3 * (1 << ((packed & 7) + 1)) : 0);
  const skip = (start: number) => {
    let at = start;
    while (bytes[at] !== 0) at += bytes[at] + 1;
    return at + 1;
  };
  const found: Block[] = [];
  let at = 13 + table(bytes[10]);
  while (bytes[at] !== 0x3b && at < bytes.length) {
    if (bytes[at] === 0x21 && bytes[at + 1] === 0xf9) {
      const packed = bytes[at + 3];
      found.push({ kind: "control", disposal: (packed >> 2) & 7, transparent: Boolean(packed & 1), delay: bytes[at + 4] | (bytes[at + 5] << 8) });
      at = skip(at + 2);
    } else if (bytes[at] === 0x21) {
      if (bytes[at + 1] === 0xff && String.fromCharCode(...bytes.subarray(at + 3, at + 14)) === "NETSCAPE2.0") found.push({ kind: "loop" });
      at = skip(at + 2);
    } else if (bytes[at] === 0x2c) {
      found.push({ kind: "image", width: bytes[at + 5] | (bytes[at + 6] << 8), height: bytes[at + 7] | (bytes[at + 8] << 8) });
      at = skip(at + 10 + table(bytes[at + 9]) + 1);
    } else {
      throw new Error(`Unexpected block ${bytes[at]} at ${at}`);
    }
  }
  return { width: bytes[6] | (bytes[7] << 8), height: bytes[8] | (bytes[9] << 8), blocks: found, trailer: at === bytes.length - 1 };
}

describe("the preview's size", () => {
  it("keeps the camera's shape with its long side at 400 pixels", () => {
    expect(previewSize(1280, 720)).toEqual({ width: 400, height: 225 });
    expect(previewSize(720, 1280)).toEqual({ width: 225, height: 400 });
    expect(previewSize(1920, 1080)).toEqual({ width: 400, height: 225 });
  });

  it("never enlarges a small camera frame, and has no size before the camera has one", () => {
    expect(previewSize(320, 240)).toEqual({ width: 320, height: 240 });
    expect(previewSize(0, 0)).toBeNull();
  });
});

describe("the preview's address", () => {
  it("serves the GIF, or its first frame alone", () => {
    expect(previewUrl("take-1")).toBe("/api/recordings/take-1/preview");
    expect(previewUrl("take/1", true)).toBe("/api/recordings/take%2F1/preview?still=1");
  });
});

describe("encoding the preview", () => {
  it("writes a GIF that loops forever at ten frames a second, one image per frame", async () => {
    const gif = (await encodePreviewGif([frame(2), frame(6), frame(10)], W, H))!;
    expect(isGif(gif)).toBe(true);
    const parsed = blocks(gif);
    expect(parsed).toMatchObject({ width: W, height: H, trailer: true });
    expect(parsed.blocks[0]).toEqual({ kind: "loop" });
    expect(parsed.blocks.filter((block) => block.kind === "image")).toEqual(Array(3).fill({ kind: "image", width: W, height: H }));
    const controls = parsed.blocks.filter((block) => block.kind === "control");
    // Every frame stays in place for the next; the frames after the first draw only what changed.
    expect(controls.map((control) => control.delay)).toEqual([10, 10, 10]);
    expect(controls.map((control) => control.disposal)).toEqual([1, 1, 1]);
    expect(controls.map((control) => control.transparent)).toEqual([false, true, true]);
  });

  it("costs far less when the picture holds still than when every pixel changes", async () => {
    const still = (await encodePreviewGif(Array.from({ length: 10 }, () => frame(4)), W, H))!;
    const changing = (await encodePreviewGif(Array.from({ length: 10 }, (_, at) => noise(at + 1)), W, H))!;
    const one = (await encodePreviewGif([frame(4)], W, H))!;
    // Nine more frames of a still picture add under 100 bytes each: their 1,200 pixels are all transparent.
    expect(still.length - one.length).toBeLessThan(9 * 100);
    expect(changing.length).toBeGreaterThan(still.length * 5);
  });

  it("leaves the camera's grain out, so a grainy picture that holds still stays small", async () => {
    const one = (await encodePreviewGif([grainy(1)], W, H))!;
    const ten = (await encodePreviewGif(Array.from({ length: 10 }, (_, at) => grainy(at + 1)), W, H))!;
    // Nine more frames of grain cost about what nine frames of a still picture do.
    expect(ten.length - one.length).toBeLessThan(9 * 150);
  });

  it("still draws a picture that moves as a whole, however much it changes", async () => {
    // Every pixel changes a lot from one frame to the next: that is movement, not grain.
    const moving = Array.from({ length: 10 }, (_, at) => noise(at + 1));
    const gif = (await encodePreviewGif(moving, W, H))!;
    const still = (await encodePreviewGif(Array.from({ length: 10 }, () => noise(1)), W, H))!;
    expect(gif.length).toBeGreaterThan(still.length * 5);
  });

  it("stops when the page no longer wants the preview", async () => {
    let pauses = 0;
    const gif = await encodePreviewGif([frame(2), frame(6), frame(10)], W, H, async () => ++pauses < 2);
    expect(gif).toBeNull();
    expect(pauses).toBe(2);
  });

  it("refuses frames that are not the given size", async () => {
    await expect(encodePreviewGif([frame(2), new Uint8ClampedArray(8)], W, H)).rejects.toThrow();
    await expect(encodePreviewGif([], W, H)).rejects.toThrow();
  });

  it("reads each frame on its own, even one that shares a larger buffer", async () => {
    const shared = new Uint8ClampedArray(W * H * 4 * 2);
    shared.set(frame(2), 0);
    shared.set(frame(10), W * H * 4);
    const fromViews = await encodePreviewGif([shared.subarray(0, W * H * 4), shared.subarray(W * H * 4)], W, H);
    const fromCopies = await encodePreviewGif([frame(2), frame(10)], W, H);
    expect(fromViews).toEqual(fromCopies);
  });
});

describe("the first frame alone", () => {
  it("is a GIF of one image with the screen, the colours and the first frame's control", async () => {
    const gif = (await encodePreviewGif([frame(2), frame(6), frame(10)], W, H))!;
    const still = firstFrameGif(gif)!;
    const parsed = blocks(still);
    expect(parsed).toMatchObject({ width: W, height: H, trailer: true });
    expect(parsed.blocks).toEqual([
      { kind: "control", disposal: 1, transparent: false, delay: 10 },
      { kind: "image", width: W, height: H },
    ]);
    // The header, the screen and the global colours are copied as they are.
    const head = 13 + 3 * (1 << ((gif[10] & 7) + 1));
    expect(still.subarray(0, head)).toEqual(gif.subarray(0, head));
    expect(still.length).toBeLessThan(gif.length);
  });

  it("is nothing for bytes that are not a whole GIF", async () => {
    const gif = (await encodePreviewGif([frame(2), frame(6)], W, H))!;
    expect(firstFrameGif(new TextEncoder().encode("<html>not a gif</html>"))).toBeNull();
    expect(firstFrameGif(gif.subarray(0, 40))).toBeNull();
    // A GIF that ends before its first image.
    const head = 13 + 3 * (1 << ((gif[10] & 7) + 1));
    const empty = new Uint8Array(head + 1);
    empty.set(gif.subarray(0, head));
    empty[head] = 0x3b;
    expect(firstFrameGif(empty)).toBeNull();
    expect(isGif(new Uint8Array([0x47, 0x49, 0x46]))).toBe(false);
  });
});
