import { afterEach, describe, expect, it, vi } from "vitest";
import { putWithProgress, savingPercent } from "./session-upload";

type Listener = ((event: { loaded: number }) => void) | null;

/** A stand-in for the browser's XMLHttpRequest that the test drives by hand. */
class FakeRequest {
  static last: FakeRequest | null = null;
  method = "";
  url = "";
  headers: Record<string, string> = {};
  body: Blob | null = null;
  status = 0;
  responseText = "";
  upload: { onprogress: Listener } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  ontimeout: (() => void) | null = null;

  constructor() {
    FakeRequest.last = this;
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }

  send(body: Blob) {
    this.body = body;
  }

  answer(status: number, text: string) {
    this.status = status;
    this.responseText = text;
    this.onload?.();
  }
}

function request(): FakeRequest {
  if (!FakeRequest.last) throw new Error("no request was sent");
  return FakeRequest.last;
}

describe("putWithProgress", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    FakeRequest.last = null;
  });

  it("sends the file and reports the bytes sent", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest);
    const file = new Blob(["0123456789"], { type: "video/webm" });
    const sent: number[] = [];
    const reply = putWithProgress("/api/recordings/r1/upload?duration_ms=88000", file, "video/webm", (bytes) => sent.push(bytes));
    const sending = request();
    expect(sending.method).toBe("PUT");
    expect(sending.url).toBe("/api/recordings/r1/upload?duration_ms=88000");
    expect(sending.headers["content-type"]).toBe("video/webm");
    expect(sending.body).toBe(file);
    sending.upload.onprogress?.({ loaded: 4 });
    sending.upload.onprogress?.({ loaded: 12 });
    sending.answer(200, JSON.stringify({ ok: true, size_bytes: 10 }));
    await expect(reply).resolves.toEqual({ ok: true, status: 200, error: null });
    // The browser may count more than the file; the report never goes past its size.
    expect(sent).toEqual([4, 10]);
  });

  it("passes on the server's refusal and its code", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest);
    const reply = putWithProgress("/u", new Blob(["x"]), "video/webm", () => undefined);
    request().answer(413, JSON.stringify({ error: "quota_exceeded" }));
    await expect(reply).resolves.toEqual({ ok: false, status: 413, error: "quota_exceeded" });
  });

  it("reads no code from an answer that is not JSON", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest);
    const reply = putWithProgress("/u", new Blob(["x"]), "video/webm", () => undefined);
    request().answer(502, "<html>Bad gateway</html>");
    await expect(reply).resolves.toEqual({ ok: false, status: 502, error: null });
  });

  it("rejects when the request gets no answer", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest);
    const failed = putWithProgress("/u", new Blob(["x"]), "video/webm", () => undefined);
    request().onerror?.();
    await expect(failed).rejects.toThrow("upload_failed");
    const aborted = putWithProgress("/u", new Blob(["x"]), "video/webm", () => undefined);
    request().onabort?.();
    await expect(aborted).rejects.toThrow("upload_aborted");
  });
});

describe("savingPercent", () => {
  it("counts whole percents of the bytes sent", () => {
    expect(savingPercent(0, 1000)).toBe(0);
    expect(savingPercent(645, 1000)).toBe(64);
    expect(savingPercent(999, 1000)).toBe(99);
  });

  it("stays under 100 until the server has answered", () => {
    expect(savingPercent(1000, 1000)).toBe(99);
    expect(savingPercent(2000, 1000)).toBe(99);
  });

  it("shows nothing sent for an empty or unknown total", () => {
    expect(savingPercent(10, 0)).toBe(0);
    expect(savingPercent(Number.NaN, 1000)).toBe(0);
  });
});
