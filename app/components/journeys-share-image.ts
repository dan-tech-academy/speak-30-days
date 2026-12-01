/*
 * "Save image" and "Share" on the share card sheet: the card drawn as a PNG of 1080 by 1350 pixels.
 *
 * The sheet previews the real card (ShareCardScreen) scaled down by a CSS transform. A transform does not
 * change layout, so every box and every glyph of the preview, measured in the window and divided by the
 * scale, sits where it sits on the card page. The image is painted from those measurements on a canvas,
 * so it follows the card's own markup and rules with no copy of their geometry and no library.
 *
 * Painted, as a page paints them: background colours with rounded corners and icons (their paths and
 * shapes) on whole pixels, and text on a whole-pixel baseline (font, colour and, where letters are spaced,
 * each letter at its measured place). The card uses nothing else: no border, shadow, gradient or image, as
 * the kit draws none. On the seeded card the image differs from a screenshot of the card page only in the
 * antialiasing of the largest figures. Browser only: call it from an event or effect.
 */

import { settle } from "./motion";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

type Box = { x: number; y: number; width: number; height: number };
type ToCard = (rect: DOMRectReadOnly) => Box;

/** The card's PNG, from the card element the sheet shows. */
export async function shareCardImage(card: HTMLElement): Promise<Blob> {
  // The card arrives in motion (its figure counting, its tiles popping in): it is measured at rest.
  settle(card);
  await loadFonts(card);
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The browser gives no 2D canvas to draw the share card on");
  const origin = card.getBoundingClientRect();
  const scale = origin.width / CARD_WIDTH;
  if (!(scale > 0)) throw new Error("The share card is not rendered, so it cannot be measured");
  // Layout places boxes on a grid of 1/64 px. Back on that grid, a value carries none of the float error
  // of the scale, so a baseline that falls on a half pixel rounds the same way on every screen.
  const onGrid = (value: number) => Math.round(value * 64) / 64;
  const toCard: ToCard = (rect) => ({
    x: onGrid((rect.left - origin.left) / scale),
    y: onGrid((rect.top - origin.top) / scale),
    width: onGrid(rect.width / scale),
    height: onGrid(rect.height / scale),
  });
  paintElement(context, card, toCard);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The canvas gave no PNG of the share card"))), "image/png");
  });
}

/** The canvas font of a computed style: "normal 700 321px "Be Vietnam Pro", system-ui, …". */
function fontOf(style: CSSStyleDeclaration): string {
  return `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
}

/** Waits for every face the card's text uses; a canvas draws with a fallback face until a face has loaded. */
async function loadFonts(card: HTMLElement): Promise<void> {
  const fonts = new Set<string>();
  const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement && node.textContent?.trim()) fonts.add(fontOf(getComputedStyle(node.parentElement)));
  }
  await Promise.all(Array.from(fonts, (font) => document.fonts.load(font)));
  await document.fonts.ready;
}

function paintElement(context: CanvasRenderingContext2D, element: Element, toCard: ToCard): void {
  const style = getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") return;
  if (element instanceof SVGSVGElement) {
    paintIcon(context, element, toCard);
    return;
  }
  paintBackground(context, element, style, toCard);
  for (const child of Array.from(element.childNodes)) {
    if (child instanceof Text) paintText(context, child, style, toCard);
    else if (child instanceof Element) paintElement(context, child, toCard);
  }
}

/** Fully transparent colours as computed styles write them. */
function isTransparent(color: string): boolean {
  return color === "transparent" || /^rgba\(.*,\s*0\)$/.test(color) || /\/\s*0\)$/.test(color);
}

/** A box with its edges on whole pixels, as browsers paint backgrounds. */
function snapped(box: Box): Box {
  const x = Math.round(box.x);
  const y = Math.round(box.y);
  return { x, y, width: Math.round(box.x + box.width) - x, height: Math.round(box.y + box.height) - y };
}

function paintBackground(context: CanvasRenderingContext2D, element: Element, style: CSSStyleDeclaration, toCard: ToCard): void {
  if (isTransparent(style.backgroundColor)) return;
  const box = snapped(toCard(element.getBoundingClientRect()));
  if (box.width <= 0 || box.height <= 0) return;
  const [topLeft, topRight, bottomRight, bottomLeft] = cornerRadii(
    [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius],
    box.width,
    box.height,
  );
  const { x, y, width, height } = box;
  context.fillStyle = style.backgroundColor;
  context.beginPath();
  context.moveTo(x + topLeft, y);
  context.arcTo(x + width, y, x + width, y + height, topRight);
  context.arcTo(x + width, y + height, x, y + height, bottomRight);
  context.arcTo(x, y + height, x, y, bottomLeft);
  context.arcTo(x, y, x + width, y, topLeft);
  context.closePath();
  context.fill();
}

/**
 * The four corner radii of a box (top left, top right, bottom right, bottom left) from computed
 * `border-*-radius` values in px or %, shrunk together when two corners of a side would overlap, as CSS
 * does. An elliptical corner ("20px 10px") is drawn round, with its horizontal radius.
 */
export function cornerRadii(values: readonly string[], width: number, height: number): [number, number, number, number] {
  const radii = values.map((value) => {
    const first = value.trim().split(/\s+/)[0] ?? "0";
    const amount = Number.parseFloat(first);
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    return first.endsWith("%") ? (amount / 100) * width : amount;
  });
  const [topLeft = 0, topRight = 0, bottomRight = 0, bottomLeft = 0] = radii;
  const fit = (side: number, sum: number) => (sum > side ? side / sum : 1);
  const factor = Math.min(
    fit(width, topLeft + topRight),
    fit(width, bottomLeft + bottomRight),
    fit(height, topLeft + bottomLeft),
    fit(height, topRight + bottomRight),
  );
  return [topLeft * factor, topRight * factor, bottomRight * factor, bottomLeft * factor];
}

/** The user-perceived characters of a text with their offsets, so a letter and its accents stay together. */
export function graphemes(text: string): Array<{ segment: string; index: number }> {
  if (typeof Intl.Segmenter === "function") {
    return Array.from(new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text), ({ segment, index }) => ({ segment, index }));
  }
  const out: Array<{ segment: string; index: number }> = [];
  let index = 0;
  for (const segment of text) {
    out.push({ segment, index });
    index += segment.length;
  }
  return out;
}

function paintText(context: CanvasRenderingContext2D, node: Text, style: CSSStyleDeclaration, toCard: ToCard): void {
  const text = node.data;
  const start = text.search(/\S/);
  if (start < 0) return;
  const end = text.trimEnd().length;
  const content = text.slice(start, end);
  context.font = fontOf(style);
  context.fillStyle = style.color;
  context.textBaseline = "alphabetic";
  // A text box spans the font's ascent and descent, so the baseline is one ascent below its top. Pages
  // draw text on a whole-pixel baseline, a half pixel rounding down the page.
  const ascent = context.measureText(content).fontBoundingBoxAscent;
  const baseline = (box: Box) => Math.round(box.y + ascent);
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const lines = range.getClientRects();
  const spacing = Number.parseFloat(style.letterSpacing);
  const spaced = Number.isFinite(spacing) && spacing !== 0;
  // One line of unspaced text is drawn whole, so the canvas shapes it as the page does (kerning, ligatures).
  if (!spaced && lines.length === 1 && !/\s{2}|[^\S ]/.test(content)) {
    const box = toCard(lines[0]);
    context.fillText(content, box.x, baseline(box));
    return;
  }
  // Spaced letters, wrapped lines and collapsed spaces: each character where the page put it.
  for (const { segment, index } of graphemes(content)) {
    if (!segment.trim()) continue;
    range.setStart(node, start + index);
    range.setEnd(node, start + index + segment.length);
    const rect = range.getClientRects()[0];
    if (!rect) continue;
    const box = toCard(rect);
    context.fillText(segment, box.x, baseline(box));
  }
}

const LINE_CAPS: readonly CanvasLineCap[] = ["butt", "round", "square"];
const LINE_JOINS: readonly CanvasLineJoin[] = ["miter", "round", "bevel"];

function lineCap(value: string): CanvasLineCap {
  return LINE_CAPS.find((cap) => cap === value) ?? "butt";
}

function lineJoin(value: string): CanvasLineJoin {
  return LINE_JOINS.find((join) => join === value) ?? "miter";
}

/** The outline of an icon's shape in its own coordinates; null for a shape the icons do not use. */
function shapePath(shape: Element): Path2D | null {
  if (shape instanceof SVGPathElement) return new Path2D(shape.getAttribute("d") ?? "");
  const path = new Path2D();
  if (shape instanceof SVGCircleElement) {
    path.arc(shape.cx.baseVal.value, shape.cy.baseVal.value, shape.r.baseVal.value, 0, Math.PI * 2);
    return path;
  }
  if (shape instanceof SVGEllipseElement) {
    path.ellipse(shape.cx.baseVal.value, shape.cy.baseVal.value, shape.rx.baseVal.value, shape.ry.baseVal.value, 0, 0, Math.PI * 2);
    return path;
  }
  if (shape instanceof SVGRectElement) {
    path.rect(shape.x.baseVal.value, shape.y.baseVal.value, shape.width.baseVal.value, shape.height.baseVal.value);
    return path;
  }
  return null;
}

function paintIcon(context: CanvasRenderingContext2D, svg: SVGSVGElement, toCard: ToCard): void {
  // Pages place an icon on whole pixels, as they do backgrounds.
  const box = snapped(toCard(svg.getBoundingClientRect()));
  const view = svg.viewBox.baseVal;
  if (!view || view.width <= 0 || view.height <= 0 || box.width <= 0 || box.height <= 0) return;
  context.save();
  context.translate(box.x, box.y);
  context.scale(box.width / view.width, box.height / view.height);
  context.translate(-view.x, -view.y);
  for (const shape of Array.from(svg.querySelectorAll("path, circle, ellipse, rect"))) {
    const path = shapePath(shape);
    if (!path) continue;
    const style = getComputedStyle(shape);
    if (style.display === "none") continue;
    if (style.fill !== "none" && !isTransparent(style.fill)) {
      context.fillStyle = style.fill;
      context.fill(path, style.fillRule === "evenodd" ? "evenodd" : "nonzero");
    }
    if (style.stroke !== "none" && !isTransparent(style.stroke)) {
      context.strokeStyle = style.stroke;
      // The stroke width is in the icon's own units, which the scale above maps to the card.
      context.lineWidth = Number.parseFloat(style.strokeWidth) || 1;
      context.lineCap = lineCap(style.strokeLinecap);
      context.lineJoin = lineJoin(style.strokeLinejoin);
      context.stroke(path);
    }
  }
  context.restore();
}
