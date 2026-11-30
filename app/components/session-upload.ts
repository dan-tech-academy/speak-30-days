/** The server's answer to an upload: its status and, on a refusal, the error code it gave. */
export type UploadReply = { ok: boolean; status: number; error: string | null };

function errorCode(body: string): string | null {
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed !== null && typeof parsed === "object" && "error" in parsed && typeof parsed.error === "string") return parsed.error;
  } catch { /* not JSON */ }
  return null;
}

/**
 * Sends a file with PUT and reports the bytes sent so far, which fetch cannot do. Resolves with the
 * server's answer; rejects only when the request never got one (no connection, aborted, timed out).
 */
export function putWithProgress(
  url: string,
  body: Blob,
  contentType: string,
  onProgress: (sentBytes: number) => void,
): Promise<UploadReply> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("content-type", contentType);
    request.upload.onprogress = (event) => onProgress(Math.min(body.size, event.loaded));
    request.onload = () => {
      resolve({ ok: request.status >= 200 && request.status < 300, status: request.status, error: errorCode(request.responseText) });
    };
    request.onerror = () => reject(new Error("upload_failed"));
    request.onabort = () => reject(new Error("upload_aborted"));
    request.ontimeout = () => reject(new Error("upload_timed_out"));
    request.send(body);
  });
}

/**
 * The share of a save that has gone out, as "Saving 64%" shows it: whole percents, and never 100
 * before the server has answered for the last byte.
 */
export function savingPercent(sentBytes: number, totalBytes: number): number {
  if (!(totalBytes > 0) || !(sentBytes > 0)) return 0;
  return Math.min(99, Math.floor(sentBytes / totalBytes * 100));
}
