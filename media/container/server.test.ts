import { createServer as createHttpServer } from "node:http";
import { createServer as createTcpServer } from "node:net";
import { execFileSync, spawn, spawnSync, type ChildProcess } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ffmpegAvailable = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;
let containerProcess: ChildProcess;
let containerPort: number;
let outboundPort: number;
let outboundConnections = 0;
let outboundRequests = 0;
let containerLog = "";
let outboundServer: ReturnType<typeof createHttpServer>;

async function freePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createTcpServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") return reject(new Error("no_port"));
      server.close((error) => error ? reject(error) : resolve(address.port));
    });
  });
}

async function waitForContainer() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${containerPort}/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("container_server_timeout");
}

beforeAll(async () => {
  containerPort = await freePort();
  outboundPort = await freePort();
  outboundServer = createHttpServer((_request, response) => {
    outboundRequests += 1;
    response.end("not a media segment");
  });
  outboundServer.on("connection", () => { outboundConnections += 1; });
  await new Promise<void>((resolve) => outboundServer.listen(outboundPort, "127.0.0.1", resolve));
  containerProcess = spawn(process.execPath, [new URL("./server.mjs", import.meta.url).pathname], {
    env: { ...process.env, PORT: String(containerPort) },
    stdio: ["ignore", "ignore", "pipe"],
  });
  containerProcess.stderr?.on("data", (chunk) => { containerLog += chunk.toString(); });
  await waitForContainer();
});

afterAll(async () => {
  containerProcess.kill("SIGTERM");
  await new Promise<void>((resolve) => {
    if (containerProcess.exitCode !== null) return resolve();
    containerProcess.once("exit", () => resolve());
  });
  await new Promise<void>((resolve) => outboundServer.close(() => resolve()));
});

describe("uploaded source format restrictions", () => {
  it.skipIf(!ffmpegAvailable).each([
    ["HLS", (url: string) => `#EXTM3U\n#EXT-X-VERSION:3\n#EXTINF:1.0,\n${url}\n#EXT-X-ENDLIST\n`],
    ["concat", (url: string) => `ffconcat version 1.0\nfile '${url}'\n`],
  ])("rejects %s input without making an HTTP request", async (_name, createSource) => {
    const response = await fetch(`http://127.0.0.1:${containerPort}/prepare`, {
      method: "POST",
      body: createSource(`http://127.0.0.1:${outboundPort}/segment`),
    });
    expect(response.status).toBe(500);
    expect(outboundConnections).toBe(0);
    expect(outboundRequests).toBe(0);
  });

  it.skipIf(!ffmpegAvailable)("decodes a WebM upload with no duration metadata", async () => {
    const source = execFileSync("ffmpeg", [
      "-v", "error", "-f", "lavfi", "-i", "sine=frequency=440:duration=2",
      "-c:a", "libopus", "-f", "webm", "-",
    ]);
    const probe = execFileSync("ffprobe", [
      "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", "-",
    ], { input: source, encoding: "utf8" });
    expect(probe.trim()).toBe("N/A");

    containerLog = "";
    const response = await fetch(`http://127.0.0.1:${containerPort}/prepare?denoise=0&chunks=0`, {
      method: "POST",
      body: source,
    });
    const responseBody = await response.text();
    expect(response.ok, `${responseBody}\n${containerLog}`).toBe(true);
    const prepared = JSON.parse(responseBody) as { duration_ms: number; chunks: unknown[] };
    expect(prepared.duration_ms).toBeGreaterThan(1_800);
    expect(prepared.duration_ms).toBeLessThan(2_200);
    expect(prepared.chunks).toEqual([]);
  });
});
