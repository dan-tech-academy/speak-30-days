import { randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import http from "node:http";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { pipeline } from "node:stream/promises";

const PORT = Number(process.env.PORT || 8080);
const INPUT_FORMATS = "matroska,webm,mov,mp4,m4a,3gp,3g2,mj2,ogg,wav,mp3";
const INPUT_OPTIONS = ["-protocol_whitelist", "file,pipe", "-format_whitelist", INPUT_FORMATS];
let busy = false;

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code) => code === 0
      ? resolve({ stdout, stderr })
      : reject(Object.assign(new Error(`${command} exited ${code}`), { stderr: stderr.slice(-4000) })));
  });
}

async function durationOf(file) {
  const { stdout } = await run("ffprobe", [
    "-v", "error", ...INPUT_OPTIONS, "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file,
  ]);
  const duration = Number(stdout.trim());
  if (Number.isFinite(duration) && duration > 0) return duration;
  const decoded = await run("ffmpeg", [
    "-hide_banner", "-nostats", ...INPUT_OPTIONS, "-i", file,
    "-vn", "-progress", "pipe:2", "-f", "null", "-",
  ]);
  const progressTimes = [...decoded.stderr.matchAll(/^out_time_ms=(\d+)/gm)];
  const progressTime = Number(progressTimes.at(-1)?.[1]) / 1_000_000;
  const statusTimes = [...decoded.stderr.matchAll(/(?:^|\s)time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
  const statusMatch = statusTimes.at(-1);
  const statusTime = statusMatch
    ? Number(statusMatch[1]) * 3600 + Number(statusMatch[2]) * 60 + Number(statusMatch[3])
    : NaN;
  const fallbackDuration = Number.isFinite(progressTime) && progressTime > 0 ? progressTime : statusTime;
  if (!Number.isFinite(fallbackDuration) || fallbackDuration <= 0) throw new Error("invalid_media_duration");
  return fallbackDuration;
}

function parseSilences(stderr, duration) {
  const silences = [];
  let start = null;
  for (const line of stderr.split(/\r?\n/)) {
    const startMatch = /silence_start:\s*(-?[\d.]+)/.exec(line);
    const endMatch = /silence_end:\s*([\d.]+)/.exec(line);
    if (startMatch) start = Math.max(0, Number(startMatch[1]));
    if (endMatch && start !== null) {
      silences.push([Math.round(start * 1000), Math.round(Number(endMatch[1]) * 1000)]);
      start = null;
    }
  }
  if (start !== null) silences.push([Math.round(start * 1000), Math.round(duration * 1000)]);
  return silences;
}

function sendJson(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(body) });
  response.end(body);
}

async function prepare(request, response, directory, url) {
  const input = join(directory, "source");
  await pipeline(request, createWriteStream(input));
  const duration = await durationOf(input);
  const denoise = url.searchParams.get("denoise") === "1";
  const audioFilter = [
    ...(denoise ? ["highpass=f=80", "arnndn=m=/models/sh.rnnn"] : []),
    "silencedetect=noise=-35dB:d=0.35",
  ].join(",");
  const detected = await run("ffmpeg", [
    "-hide_banner", ...INPUT_OPTIONS, "-i", input, "-vn", "-af", audioFilter, "-f", "null", "-",
  ]);
  const silences = parseSilences(detected.stderr, duration);
  const chunks = [];
  if (url.searchParams.get("chunks") !== "0") {
    for (let start = 0; start < duration; start += 30) {
      const output = join(directory, `chunk-${chunks.length}.mp3`);
      await run("ffmpeg", [
        "-hide_banner", "-loglevel", "error", "-ss", String(start), ...INPUT_OPTIONS, "-i", input,
        "-t", String(Math.min(30, duration - start)), "-vn", "-ac", "1", "-ar", "16000",
        "-b:a", "32k", "-f", "mp3", output,
      ]);
      chunks.push({ start_ms: Math.round(start * 1000), mp3_base64: (await readFile(output)).toString("base64") });
    }
  }
  sendJson(response, 200, { duration_ms: Math.round(duration * 1000), silences, chunks });
}

async function render(request, response, directory, url) {
  const input = join(directory, "source");
  const output = join(directory, url.searchParams.get("kind") === "video" ? "cleaned.mp4" : "cleaned.m4a");
  await pipeline(request, createWriteStream(input));
  const encoded = request.headers["x-edit-plan"];
  if (typeof encoded !== "string") throw new Error("edit_plan_missing");
  const plan = JSON.parse(Buffer.from(encoded.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
  if (!Array.isArray(plan.segments) || !plan.segments.length) throw new Error("edit_plan_invalid");
  const selection = plan.segments.map(([start, end]) => `between(t,${(start / 1000).toFixed(3)},${(end / 1000).toFixed(3)})`).join("+");
  const audioEnhancement = plan.denoise
    ? ",highpass=f=80,arnndn=m=/models/sh.rnnn,afftdn=nf=-25,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,loudnorm=I=-16:TP=-1.5:LRA=11"
    : "";
  const video = url.searchParams.get("kind") === "video";
  const frameSegments = plan.segments.map(([start, end]) => {
    const startFrame = Math.ceil(start * 30 / 1000);
    const endFrame = Math.max(startFrame + 1, Math.ceil(end * 30 / 1000));
    return { startFrame, endFrame };
  });
  const videoSelection = frameSegments
    .map(({ startFrame, endFrame }) => `gte(n,${startFrame})*lt(n,${endFrame})`)
    .join("+");
  const videoAudioSelection = frameSegments
    .map(({ startFrame, endFrame }) =>
      `gte(t,${(startFrame / 30).toFixed(6)})*lt(t,${(endFrame / 30).toFixed(6)})`)
    .join("+");
  const graph = video
    ? `[0:v]fps=30,select='${videoSelection}',setpts=N/30/TB,scale=w='min(1280,iw)':h='min(720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p[v];[0:a]aselect='${videoAudioSelection}',asetpts=N/SR/TB${audioEnhancement}[a]`
    : `[0:a]aselect='${selection}',asetpts=N/SR/TB${audioEnhancement}[a]`;
  const filterScript = join(directory, "filters.txt");
  await writeFile(filterScript, graph);
  const args = ["-hide_banner", "-loglevel", "error", ...INPUT_OPTIONS, "-i", input, "-filter_complex_script", filterScript];
  if (video) {
    args.push("-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
      "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-c:a", "aac", "-b:a", "128k", output);
  } else {
    args.push("-map", "[a]", "-vn", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", output);
  }
  await run("ffmpeg", args);
  const file = await stat(output);
  const durationMs = Math.round((await durationOf(output)) * 1000);
  response.writeHead(200, {
    "content-type": video ? "video/mp4" : "audio/mp4",
    "content-length": String(file.size),
    "x-duration-ms": String(durationMs),
  });
  await pipeline(createReadStream(output), response);
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  if (request.method === "GET" && url.pathname === "/health") {
    response.writeHead(200, { "content-type": "text/plain" });
    response.end("ok");
    return;
  }
  if (busy) return sendJson(response, 409, { error: "busy" });
  if (request.method !== "POST" || !["/prepare", "/render"].includes(url.pathname)) {
    response.writeHead(404);
    response.end();
    return;
  }
  busy = true;
  const directory = `/tmp/${randomUUID()}`;
  try {
    await mkdir(directory, { recursive: true });
    if (url.pathname === "/prepare") await prepare(request, response, directory, url);
    else await render(request, response, directory, url);
  } catch (error) {
    console.error(error?.stderr ?? error);
    if (!response.headersSent) sendJson(response, 500, { error: "media_failed" });
    else response.destroy(error);
  } finally {
    // Release the slot before cleanup: the response is already sent and each job has its own directory,
    // so a caller that retries immediately must not see a stale "busy".
    busy = false;
    await rm(directory, { recursive: true, force: true });
  }
});

server.listen(PORT, "0.0.0.0");
