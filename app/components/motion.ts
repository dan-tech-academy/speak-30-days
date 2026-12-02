/* Motion that needs a script: what CSS alone cannot ease (a fold's height, an element leaving the page).
   Durations and curves match the tokens of app/styles/motion.css. */

import type { CSSProperties } from "react";

const SLOW_MS = 380;
const LEAVE_MS = 320;
const EASE = "cubic-bezier(.2, .8, .2, 1)";

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The style that shakes a refused answer once more each time `refusals` grows, as a refused code does; none
 * before the first refusal. The two names hold the same keyframes, so a new name plays them again.
 */
export function shakeStyle(refusals: number): CSSProperties | undefined {
  return refusals > 0 ? { animation: `${refusals % 2 ? "m-shake" : "m-shake-again"} .5s var(--m-ease)` } : undefined;
}

const folds = new WeakMap<HTMLDetailsElement, { animation: Animation; opening: boolean }>();

/** The height of a fold showing only its summary. */
function closedHeight(fold: HTMLDetailsElement, summary: HTMLElement): number {
  const style = getComputedStyle(fold);
  return summary.offsetHeight + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
}

/**
 * Opens or closes a `details.fold` by easing its height, the way the person's tap asked: from closed it
 * opens, from open it closes, and a tap during the motion turns it back from where it is.
 */
export function toggleFold(fold: HTMLDetailsElement): void {
  const summary = fold.querySelector<HTMLElement>(":scope > summary");
  if (!summary) return;
  const running = folds.get(fold);
  const opening = running ? !running.opening : !fold.open;
  const from = fold.getBoundingClientRect().height;
  running?.animation.cancel();
  fold.open = true;
  // The chevron turns back as the fold starts closing, not once it has closed.
  if (opening) delete fold.dataset.closing;
  else fold.dataset.closing = "";
  const to = opening ? fold.getBoundingClientRect().height : closedHeight(fold, summary);
  fold.style.overflow = "hidden";
  const animation = fold.animate({ height: [`${from}px`, `${to}px`] }, { duration: SLOW_MS, easing: EASE });
  const body = Array.from(fold.children).filter((child) => child !== summary);
  for (const child of body) child.animate({ opacity: opening ? [0, 1] : [1, 0] }, { duration: opening ? SLOW_MS : SLOW_MS / 2, easing: "ease", fill: opening ? "none" : "forwards" });
  folds.set(fold, { animation, opening });
  animation.onfinish = () => {
    folds.delete(fold);
    fold.style.overflow = "";
    delete fold.dataset.closing;
    if (!opening) fold.open = false;
    for (const child of body) for (const fade of child.getAnimations()) fade.cancel();
  };
}

/**
 * Folds an element away (height and opacity to nothing) before the page drops it, such as a journey or a
 * take that was just deleted. Resolves when it has gone; the element stays folded until it is removed.
 */
export function collapseAway(element: unknown): Promise<void> {
  if (!(element instanceof HTMLElement) || prefersReducedMotion() || element.getClientRects().length === 0) return Promise.resolve();
  // An item in a row (a pill among pills) folds its width; an item in a column folds its height. The
  // minimum size folds too, or a row with a minimum height (a list row) would keep its room.
  const parent = element.parentElement ? getComputedStyle(element.parentElement) : null;
  const inRow = parent !== null && parent.display.includes("flex") && !parent.flexDirection.startsWith("column");
  const { width, height } = element.getBoundingClientRect();
  element.style.overflow = "hidden";
  // A narrowing pill keeps its label on one line instead of growing taller.
  if (inRow) element.style.whiteSpace = "nowrap";
  const keyframes: Keyframe[] = inRow
    ? [
      { width: `${width}px`, minWidth: "0px", opacity: 1 },
      { width: "0px", minWidth: "0px", opacity: 0, paddingLeft: "0px", paddingRight: "0px", marginLeft: "0px", marginRight: "0px" },
    ]
    : [
      { height: `${height}px`, minHeight: "0px", opacity: 1 },
      { height: "0px", minHeight: "0px", opacity: 0, paddingTop: "0px", paddingBottom: "0px", marginTop: "0px", marginBottom: "0px" },
    ];
  const animation = element.animate(keyframes, { duration: LEAVE_MS, easing: EASE, fill: "forwards" });
  return animation.finished.then(
    () => undefined,
    () => undefined,
  );
}

const glides = new WeakMap<HTMLElement, Animation>();

/**
 * Eases an element from the height it had (`from`, measured before its content changed) to the height its
 * new content gives it, instead of jumping; what does not fit yet is clipped while it eases.
 */
export function glideHeight(element: HTMLElement, from: number): void {
  glides.get(element)?.cancel();
  const to = element.offsetHeight;
  if (prefersReducedMotion() || from === 0 || to === 0 || Math.abs(to - from) < 2) return;
  glides.set(element, element.animate(
    [{ height: `${from}px`, overflow: "hidden" }, { height: `${to}px`, overflow: "hidden" }],
    { duration: 520, easing: EASE },
  ));
}

/* A copy of a dialog plays its leaving motion after React has removed the dialog itself. The copy sits in
   a wrapper with the screen root's classes, so the kit's ".s30 …" rules still draw it, while the wrapper's
   own box takes no room and no clicks. */
const LEAVING_WRAPPER = "position:fixed;inset:0;z-index:30;display:block;width:auto;min-height:0;margin:0;padding:0;background:none;pointer-events:none";

/** Copies a dialog overlay as it is now, ready to leave. Null when there is nothing to show. */
export function copyLeavingDialog(overlay: HTMLElement): HTMLElement | null {
  if (prefersReducedMotion() || overlay.getClientRects().length === 0) return null;
  const root = overlay.closest(".s30");
  const theme = overlay.parentElement?.closest(".is-studio, .is-white, .is-gray");
  const wrapper = document.createElement("div");
  wrapper.className = [root?.className ?? "s30", theme && theme !== root ? theme.className : ""].join(" ").trim();
  wrapper.setAttribute("style", LEAVING_WRAPPER);
  wrapper.setAttribute("aria-hidden", "true");
  wrapper.inert = true;
  const copy = overlay.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  for (const element of copy.querySelectorAll("[id]")) element.removeAttribute("id");
  // Typed values are not attributes; copy them so the fields do not empty as the dialog leaves.
  const fields = overlay.querySelectorAll("input, textarea, select");
  const copies = copy.querySelectorAll("input, textarea, select");
  fields.forEach((field, index) => {
    const twin = copies[index] as HTMLInputElement | undefined;
    if (twin) twin.value = (field as HTMLInputElement).value;
  });
  // A dialog that replaced another holds its scrim still with an inline style; its copy fades it out.
  copy.style.removeProperty("animation");
  copy.classList.add("is-leaving");
  copy.dataset.scrollTop = String(overlay.scrollTop);
  wrapper.appendChild(copy);
  return wrapper;
}

/** Plays a copied dialog's leaving motion, then removes it. A dialog that opened in its place keeps the scrim. */
export function playLeavingDialog(wrapper: HTMLElement): void {
  document.body.appendChild(wrapper);
  const copy = wrapper.firstElementChild as HTMLElement | null;
  if (!copy) return;
  copy.scrollTop = Number(copy.dataset.scrollTop ?? 0);
  const next = Array.from(document.querySelectorAll<HTMLElement>(".confirm:not(.is-leaving)")).find((overlay) => overlay.getClientRects().length > 0);
  if (next) {
    copy.classList.add("is-chained");
    next.style.animation = "none";
  }
  const tile = copy.querySelector(".confirm-tile");
  const remove = () => wrapper.remove();
  tile?.addEventListener("animationend", (event) => {
    if (event.target === tile) remove();
  });
  window.setTimeout(remove, 600);
}

/* Marketing blocks that rise in as they scroll into view: section heads, tiles, plans, questions. */
const REVEALED = [
  ".s30 .w-band .w-head",
  ".s30 .w-band :is(.w-steps, .w-trio, .w-weeks, .w-duo, .w-proof, .w-plans, .w-faq) > *",
  ".s30 .w-band :is(.w-sheet, .w-tabs, .w-final, .w-table)",
  ".s30 .w-footer",
  // Inside the app: cards, rows, take tiles and folds below the window (a block of main arrives on its own),
  // and a block of main that asks to wait for the scroll (m-scroll), such as a finished journey's table.
  ".s30 main :is(.card, .list > *, a.tk-take, a.dj-take, .fold):not(main > *)",
  // The rows of Free and Pro compared, one by one.
  ".s30 .pr-cmp tbody > tr",
  // Progress's heading of what the AI measured, which sits below the window on a phone.
  ".s30 section[aria-labelledby='pg-ai'] > h2",
  // Each question of the self-rating, its scale rippling in as it scrolls into view.
  ".s30 main .stack:has(> .scale)",
  // The week names over a journey's takes.
  ".s30 section[aria-labelledby^='tk-week-'] > h2",
  ".s30 section[aria-labelledby^='dj-week-'] > h3",
  ".s30 .m-scroll",
].join(", ");

/**
 * Marks the marketing blocks still below the window and lets each rise in as it scrolls into view, with
 * its siblings a beat apart; its figures count up as it rises. What is already in view is left as it is,
 * so nothing blinks on arrival. The marks go once the block is in, so the block's own hover motion is
 * untouched afterwards.
 */
export function revealOnScroll(): () => void {
  if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") return () => undefined;
  const below = window.innerHeight * 0.92;
  const items = Array.from(document.querySelectorAll<HTMLElement>(REVEALED)).filter(
    (item) => !item.classList.contains("m-reveal") && item.getClientRects().length > 0 && item.getBoundingClientRect().top > below,
  );
  if (items.length === 0) return () => undefined;
  const stops: (() => void)[] = [];
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const item = entry.target as HTMLElement;
      observer.unobserve(item);
      item.classList.add("is-in");
      // What moves inside the block starts afresh as the block rises: it may have begun at the first paint,
      // before the block was marked to wait.
      for (const animation of item.getAnimations({ subtree: true })) {
        if (animation instanceof CSSAnimation) animation.currentTime = 0;
      }
      for (const figure of item.querySelectorAll<HTMLElement>(FIGURES)) {
        const stop = countUp(figure);
        if (stop) stops.push(stop);
      }
      const settle = (event: TransitionEvent) => {
        if (event.target !== item || event.propertyName !== "opacity") return;
        item.removeEventListener("transitionend", settle);
        item.classList.remove("m-reveal", "is-in");
        item.style.removeProperty("--m-i");
      };
      item.addEventListener("transitionend", settle);
    }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  for (const item of items) {
    const siblings = item.parentElement ? Array.from(item.parentElement.children).filter((child) => items.includes(child as HTMLElement)) : [];
    item.style.setProperty("--m-i", String(Math.min(4, Math.max(0, siblings.indexOf(item)))));
    item.classList.add("m-reveal");
    // A mark that stays once the block is in, so a block with an arrival of its own (m-scroll) does not
    // play it again when the reveal's classes go.
    item.dataset.reveal = "";
    observer.observe(item);
  }
  return () => {
    observer.disconnect();
    for (const stop of stops) stop();
  };
}

/*
 * Figures that count up: a number standing alone in a figure's text ("12", "2.3", "96%") or a length ("01:31").
 * m-count marks a number inside a line, such as the storage used on Me.
 */
const FIGURES = ":is(.num, .stat-value, .sc-num, .m-count)";
/** As long as a bar takes to fill (--m-fill in motion.css), so a figure and its bar land together. */
const COUNT_MS = 1000;

type Countable = { to: number; write: (value: number) => string };

/**
 * How a figure's text counts up: the value it ends on and how each step is written, with the figure's own
 * decimals, percent sign, or minutes and seconds. Null for any other text, and for a whole number below 2,
 * which has nothing to count through.
 */
export function countable(text: string): Countable | null {
  const number = text.match(/^(\s*)(\d{1,4})(?:\.(\d{1,2}))?(%?)(\s*)$/);
  if (number) {
    const [, before, whole, decimals = "", percent, after] = number;
    const to = Number(decimals ? `${whole}.${decimals}` : whole);
    if (decimals ? to === 0 : to < 2) return null;
    return { to, write: (value) => `${before}${value.toFixed(decimals.length)}${percent}${after}` };
  }
  const length = text.match(/^(\s*)(\d{1,2}):([0-5]\d)(\s*)$/);
  if (length) {
    const [, before, minutes, seconds, after] = length;
    const to = Number(minutes) * 60 + Number(seconds);
    if (to < 2) return null;
    return {
      to,
      write: (value) => {
        const total = Math.round(value);
        return `${before}${String(Math.floor(total / 60)).padStart(minutes.length, "0")}:${String(total % 60).padStart(2, "0")}${after}`;
      },
    };
  }
  return null;
}

/** The count running in a figure's text, so a second count first puts the figure's own text back. */
const counting = new WeakMap<ChildNode, () => void>();

/**
 * Counts a figure up from zero in a little under a second, the way a dashboard fills in, and ends on the
 * server's own text. A count that the page rewrites while it runs (the figure changed) lets go. Returns what
 * stops it early, or null when the figure has nothing to count.
 */
function countUp(figure: HTMLElement): (() => void) | null {
  for (const node of Array.from(figure.childNodes)) {
    if (node.nodeType !== Node.TEXT_NODE) continue;
    counting.get(node)?.();
    const text = node.nodeValue ?? "";
    const count = countable(text);
    if (!count) continue;
    const start = performance.now();
    let frame = 0;
    let written = count.write(0);
    const stop = () => {
      cancelAnimationFrame(frame);
      counting.delete(node);
      if (node.nodeValue === written) node.nodeValue = text;
    };
    const step = (now: number) => {
      if (node.nodeValue !== written) {
        counting.delete(node);
        return;
      }
      const progress = Math.min(1, (now - start) / COUNT_MS);
      written = progress < 1 ? count.write(count.to * (1 - Math.pow(1 - progress, 3))) : text;
      node.nodeValue = written;
      if (progress < 1) frame = requestAnimationFrame(step);
      else counting.delete(node);
    };
    node.nodeValue = written;
    frame = requestAnimationFrame(step);
    counting.set(node, stop);
    return stop;
  }
  return null;
}

/**
 * Counts up the figures in view as a page opens. Figures below the window count as their block rises into
 * view (revealOnScroll), so the marks of that reveal, set first, are skipped here.
 */
export function countUpFigures(): () => void {
  if (prefersReducedMotion()) return () => undefined;
  const stops: (() => void)[] = [];
  for (const figure of document.querySelectorAll<HTMLElement>(`.s30 ${FIGURES}`)) {
    if (figure.getClientRects().length === 0 || figure.closest(".m-reveal")) continue;
    const { top, bottom } = figure.getBoundingClientRect();
    if (bottom < 0 || top > window.innerHeight) continue;
    const stop = countUp(figure);
    if (stop) stops.push(stop);
  }
  return () => {
    for (const stop of stops) stop();
  };
}

/** Counts up the figures inside `root`, such as a card that opens in a sheet; returns what stops them. */
export function countUpWithin(root: HTMLElement): () => void {
  if (prefersReducedMotion()) return () => undefined;
  const stops: (() => void)[] = [];
  for (const figure of root.querySelectorAll<HTMLElement>(FIGURES)) {
    const stop = countUp(figure);
    if (stop) stops.push(stop);
  }
  return () => {
    for (const stop of stops) stop();
  };
}

/**
 * Brings everything moving inside `root` to its end: a figure counting up shows its own text, and every
 * animation and transition finishes (one that never ends stops). A picture taken of `root` now is the one
 * at rest, such as the share card's image.
 */
export function settle(root: HTMLElement): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) counting.get(node as ChildNode)?.();
  for (const animation of root.getAnimations({ subtree: true })) {
    try {
      animation.finish();
    } catch {
      animation.cancel();
    }
  }
}

/**
 * A link to a section of the page it is on glides there instead of jumping, and the address takes the
 * section's name without a new history entry. Returns false when the link leads elsewhere.
 */
export function glideToSection(link: HTMLAnchorElement): boolean {
  const url = new URL(link.href, window.location.href);
  if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || url.search !== window.location.search || !url.hash) return false;
  const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
  if (!target) return false;
  target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  window.history.replaceState(window.history.state, "", url.hash);
  return true;
}
