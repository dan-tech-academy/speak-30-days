"use client";

import { useEffect, useLayoutEffect, useRef, type ComponentPropsWithRef } from "react";
import { textCount } from "@/lib/profile-rules";

/**
 * Fits a text box to its text where the page's CSS leaves its height alone: the profile dialog's boxes grow with
 * `field-sizing: content`, which older browsers lack, and setup's boxes have no such rule. The box's rows stay its
 * least height. A box the window hides is left as it is, and fitted once it shows.
 */
function fitToText(box: HTMLTextAreaElement) {
  if (box.getClientRects().length === 0) return;
  const style = getComputedStyle(box);
  if (style.getPropertyValue("field-sizing") === "content") return;
  // The field keeps its height while the box is measured, so whatever scrolls around it stays where it was.
  const field = box.parentElement;
  const held = field?.style.minHeight ?? "";
  if (field) field.style.minHeight = `${field.offsetHeight}px`;
  box.style.height = "auto";
  const borders = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
  box.style.height = `${box.scrollHeight + borders}px`;
  if (field) field.style.minHeight = held;
}

type GrowTextProps = Omit<ComponentPropsWithRef<"textarea">, "className" | "id" | "value" | "maxLength" | "children"> & {
  /** The box's id; the count under it is `${id}-count`. */
  id: string;
  value: string;
  /** The most characters the box takes, which its count states. */
  maxLength: number;
};

/**
 * A text box of the boards (`textarea.input`) that grows with its text, with the count "460/500" under it
 * (`p.caption.pf-count`, which the box names in `aria-describedby`) from 400 of its 500 characters, and under an
 * older text that is over the limit. `rows` is its least height, one line unless given. Its other props go to the
 * textarea; `aria-describedby` names a line under it, such as the error line, besides the count.
 */
export function GrowText({ id, value, maxLength, rows = 1, ref, "aria-describedby": describedBy, ...props }: GrowTextProps) {
  const box = useRef<HTMLTextAreaElement | null>(null);
  const countLine = useRef<HTMLParagraphElement | null>(null);
  const count = textCount(value.length, maxLength);
  const countId = `${id}-count`;

  // Fitted before the browser paints, so the box never shows its text cut off.
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    fitToText(element);
    // The browser keeps the caret in view as the box grows; typing at the end keeps the count under it in view too.
    if (document.activeElement === element && element.selectionEnd === element.value.length) {
      countLine.current?.scrollIntoView({ block: "nearest" });
    }
  }, [value]);

  // A new width wraps the text anew, a box that comes into view has a size to fit at last, and the page's font
  // changes how long the text runs.
  useEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    let live = true;
    let frame = 0;
    let width = -1;
    const refit = () => {
      if (!live) return;
      cancelAnimationFrame(frame);
      // In the next frame: resizing the box inside the observer's callback would resize what it observes.
      frame = requestAnimationFrame(() => fitToText(element));
    };
    const observer = new ResizeObserver(([entry]) => {
      // The box's own height changes as it is fitted; only a new width calls for another fit.
      if (!entry || entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      refit();
    });
    observer.observe(element);
    void document.fonts?.ready.then(refit);
    return () => {
      live = false;
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  const described = [describedBy, count ? countId : null].filter(Boolean).join(" ") || undefined;

  return (
    <>
      <textarea
        {...props}
        ref={(element) => {
          box.current = element;
          if (typeof ref === "function") ref(element);
          else if (ref) ref.current = element;
        }}
        className="input"
        id={id}
        rows={rows}
        maxLength={maxLength}
        value={value}
        aria-describedby={described}
      ></textarea>
      {count && <p ref={countLine} id={countId} className="caption pf-count">{count}</p>}
    </>
  );
}
