import { Container, getContainer } from "@cloudflare/containers";
import { WorkflowEntrypoint } from "cloudflare:workers";
import { planEdit, type Word } from "./edit-plan";
import { isFinalizedOutput } from "./workflow-finalize";

type Params = { versionId: string };
type MediaEnv = {
  DB: D1Database;
  RECORDINGS: R2Bucket;
  AI: Ai;
  MEDIA_CONTAINER: DurableObjectNamespace<MediaContainer>;
};
type WorkflowInput = Parameters<WorkflowEntrypoint<MediaEnv, Params>["run"]>[0];
type WorkflowStep = Parameters<WorkflowEntrypoint<MediaEnv, Params>["run"]>[1];
type Metadata = {
  versionId: string;
  userId: string;
  recordingId: string;
  sourceKey: string;
  sourceMime: string;
  language: string;
  script: string;
  options: { denoise: boolean; cut_silence: boolean; cut_fillers: boolean };
};
function outputKeyFor(metadata: Metadata) {
  const kind = metadata.sourceMime.startsWith("video/") ? "mp4" : "m4a";
  return `users/${metadata.userId}/recordings/${metadata.recordingId}/cleaned-${metadata.versionId}.${kind}`;
}
type Prepared = {
  duration_ms: number;
  silences: [number, number][];
  chunks: { start_ms: number; mp3_base64: string }[];
};

export class MediaContainer extends Container<MediaEnv> {
  defaultPort = 8080;
  sleepAfter = "1m";
}

export class CleanRecordingWorkflow extends WorkflowEntrypoint<MediaEnv, Params> {
  async run(event: WorkflowInput, step: WorkflowStep) {
    const { versionId } = event.payload;
    const workPrefix = `work/${versionId}/`;
    let stage: "prepare" | "transcribe" | "render" = "prepare";
    let metadata: Metadata | null = null;
    let outputKey: string | null = null;
    try {
      metadata = await step.do("load", { retries: { limit: 1, delay: "1 second", backoff: "constant" } }, async () => {
        const row = await this.env.DB.prepare(
          `SELECT v.id AS versionId, v.user_id AS userId, r.id AS recordingId, r.r2_key AS sourceKey,
            r.mime_type AS sourceMime, p.language, d.script, v.options_json AS optionsJson
           FROM recording_versions v
           JOIN recordings r ON r.id = v.recording_id AND r.user_id = v.user_id
           JOIN plans p ON p.id = r.plan_id
           JOIN plan_days d ON d.plan_id = r.plan_id AND d.day_number = r.day_number
           WHERE v.id = ? AND v.status IN ('queued', 'processing')`,
        ).bind(versionId).first<{
          versionId: string; userId: string; recordingId: string; sourceKey: string;
          sourceMime: string; language: string; script: string | null; optionsJson: string;
        }>();
        if (!row) return null;
        await this.env.DB.prepare(
          "UPDATE recording_versions SET status = 'processing', updated_at = ? WHERE id = ? AND status = 'queued'",
        ).bind(Date.now(), versionId).run();
        return {
          versionId: row.versionId,
          userId: row.userId,
          recordingId: row.recordingId,
          sourceKey: row.sourceKey,
          sourceMime: row.sourceMime,
          language: row.language,
          script: row.script ?? "",
          options: JSON.parse(row.optionsJson),
        };
      });
      if (!metadata) return { status: "stopped" };

      const prepared = await step.do(
        "prepare",
        { retries: { limit: 5, delay: "30 seconds", backoff: "exponential" }, timeout: "30 minutes" },
        async () => {
          const source = await this.env.RECORDINGS.get(metadata!.sourceKey);
          if (!source) throw new Error("source_missing");
          const body = new FixedLengthStream(source.size);
          const [response] = await Promise.all([
            getContainer(this.env.MEDIA_CONTAINER, versionId).fetch(
              new Request(`http://container/prepare?silence_db=-35&silence_min_ms=350&denoise=${metadata!.options.denoise ? "1" : "0"}&chunks=${metadata!.options.cut_fillers ? "1" : "0"}`, {
                method: "POST",
                headers: { "content-length": String(source.size) },
                body: body.readable,
              }),
            ),
            source.body.pipeTo(body.writable),
          ]);
          if (!response.ok || !response.body) throw new Error("prepare_failed");
          const data = await response.json() as Prepared;
          await this.env.RECORDINGS.put(`${workPrefix}prepare.json`, JSON.stringify(data), {
            httpMetadata: { contentType: "application/json" },
          });
          return { duration_ms: data.duration_ms, chunk_count: data.chunks.length };
        },
      );
      if (!(await this.recordingExists(metadata.recordingId))) {
        return step.do("stop-after-prepare", { retries: { limit: 2, delay: "5 seconds", backoff: "exponential" } },
          () => this.stop(metadata!, workPrefix));
      }

      let words: Word[] = [];
      if (metadata.options.cut_fillers) {
        stage = "transcribe";
        const preparedObject = await this.env.RECORDINGS.get(`${workPrefix}prepare.json`);
        if (!preparedObject) throw new Error("prepare_missing");
        const prep = await preparedObject.json<Prepared>();
        const language = metadata.language.trim().split(/[-_]/)[0].toLowerCase();
        const languageHint = /^[a-z]{2,3}$/.test(language) ? language : undefined;
        for (const [index, chunk] of prep.chunks.entries()) {
          await step.do(
            `transcribe-${index}`,
            { retries: { limit: 3, delay: "2 seconds", backoff: "exponential" } },
            async () => {
              const result = await this.env.AI.run("@cf/openai/whisper-large-v3-turbo", {
                audio: chunk.mp3_base64,
                ...(languageHint ? { language: languageHint } : {}),
                condition_on_previous_text: false,
              }) as { segments?: { words?: { word?: string; text?: string; start?: number; end?: number }[] }[] };
              const chunkWords = (result.segments ?? []).flatMap((segment) => segment.words ?? [])
                .map((word) => ({
                  text: word.word ?? word.text ?? "",
                  start_ms: chunk.start_ms + Math.round((word.start ?? 0) * 1000),
                  end_ms: chunk.start_ms + Math.round((word.end ?? 0) * 1000),
                }))
                .filter((word) => word.text && word.end_ms > word.start_ms);
              await this.env.RECORDINGS.put(`${workPrefix}words-${index}.json`, JSON.stringify(chunkWords));
              return { count: chunkWords.length };
            },
          );
        }
        const combined: Word[] = [];
        for (let index = 0; index < prep.chunks.length; index += 1) {
          const object = await this.env.RECORDINGS.get(`${workPrefix}words-${index}.json`);
          if (object) combined.push(...await object.json<Word[]>());
        }
        words = combined;
        await step.do("save-transcript", { retries: { limit: 2, delay: "5 seconds", backoff: "exponential" } }, async () => {
          await this.env.RECORDINGS.put(
            `users/${metadata!.userId}/recordings/${metadata!.recordingId}/transcript.json`,
            JSON.stringify({ words }),
            { httpMetadata: { contentType: "application/json" } },
          );
          return { count: words.length };
        });
      }
      if (!(await this.recordingExists(metadata.recordingId))) {
        return step.do("stop-after-transcribe", { retries: { limit: 2, delay: "5 seconds", backoff: "exponential" } },
          () => this.stop(metadata!, workPrefix));
      }

      stage = "render";
      const prepObject = await this.env.RECORDINGS.get(`${workPrefix}prepare.json`);
      if (!prepObject) throw new Error("prepare_missing");
      const prep = await prepObject.json<Prepared>();
      const plan = await step.do(
        "plan-edit",
        { retries: { limit: 1, delay: "1 second", backoff: "constant" } },
        async () => {
          const edit = planEdit({
            durationMs: prep.duration_ms,
            silences: prep.silences,
            words: metadata!.options.cut_fillers ? words : [],
            script: metadata!.script,
            language: metadata!.language,
            options: metadata!.options,
          });
          await this.env.RECORDINGS.put(`${workPrefix}plan.json`, JSON.stringify(edit));
          return edit;
        },
      );
      const rendered = await step.do(
        "render",
        { retries: { limit: 5, delay: "30 seconds", backoff: "exponential" }, timeout: "30 minutes" },
        async () => {
          const source = await this.env.RECORDINGS.get(metadata!.sourceKey);
          if (!source) throw new Error("source_missing");
          const kind = metadata!.sourceMime.startsWith("video/") ? "video" : "audio";
          const encoded = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({
            segments: plan.segments,
            denoise: metadata!.options.denoise,
          })))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
          const body = new FixedLengthStream(source.size);
          const [response] = await Promise.all([
            getContainer(this.env.MEDIA_CONTAINER, versionId).fetch(
              new Request(`http://container/render?kind=${kind}`, {
                method: "POST",
                headers: { "content-length": String(source.size), "x-edit-plan": encoded },
                body: body.readable,
              }),
            ),
            source.body.pipeTo(body.writable),
          ]);
          if (!response.ok || !response.body) throw new Error("render_failed");
          const sizeBytes = Number(response.headers.get("content-length"));
          const durationMs = Number(response.headers.get("x-duration-ms"));
          const mimeType = response.headers.get("content-type") ?? (kind === "video" ? "video/mp4" : "audio/mp4");
          if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) throw new Error("render_size_missing");
          const fixed = new FixedLengthStream(sizeBytes);
          const key = outputKeyFor(metadata!);
          try {
            await Promise.all([
              this.env.RECORDINGS.put(key, fixed.readable, { httpMetadata: { contentType: mimeType } }),
              response.body.pipeTo(fixed.writable),
            ]);
          } catch (error) {
            await this.env.RECORDINGS.delete(key);
            throw error;
          }
          return { key, size_bytes: sizeBytes, duration_ms: durationMs, mime_type: mimeType };
        },
      );
      outputKey = rendered.key;
      const finalized = await step.do(
        "finalize",
        { retries: { limit: 2, delay: "5 seconds", backoff: "exponential" } },
        async () => {
          const current = await this.env.DB.prepare(
            "SELECT status, r2_key, size_bytes FROM recording_versions WHERE id = ? AND user_id = ?",
          ).bind(versionId, metadata!.userId).first<{ status: string; r2_key: string | null; size_bytes: number }>();
          if (current && isFinalizedOutput(current, rendered.key)) {
            return { status: "ready", size_bytes: current.size_bytes };
          }
          if (current?.status === "ready") {
            if (current.r2_key !== rendered.key) await this.env.RECORDINGS.delete(rendered.key);
            return { status: "ready", size_bytes: current.size_bytes };
          }
          if (current?.status !== "processing" || !(await this.recordingExists(metadata!.recordingId))) {
            await this.env.RECORDINGS.delete(rendered.key);
            if (!(await this.recordingExists(metadata!.recordingId))) await this.stop(metadata!, workPrefix);
            return { status: "stopped" };
          }

          const charged = await this.env.DB.batch([
            this.env.DB.prepare(
              `UPDATE users SET storage_used_bytes = storage_used_bytes + ?
               WHERE id = ? AND storage_used_bytes + ? <= storage_quota_bytes
                 AND EXISTS (SELECT 1 FROM recordings WHERE id = ? AND user_id = ?)`,
            ).bind(rendered.size_bytes, metadata!.userId, rendered.size_bytes, metadata!.recordingId, metadata!.userId),
            this.env.DB.prepare(
              `UPDATE recording_versions SET status = 'ready', r2_key = ?, mime_type = ?,
                 size_bytes = ?, duration_ms = ?, edit_json = ?, error = NULL, updated_at = ?
               WHERE id = ? AND status = 'processing' AND changes() > 0
                 AND EXISTS (SELECT 1 FROM recordings WHERE id = ? AND user_id = ?)`,
            ).bind(rendered.key, rendered.mime_type, rendered.size_bytes, rendered.duration_ms, JSON.stringify(plan),
              Date.now(), versionId, metadata!.recordingId, metadata!.userId),
          ]);
          if (!(charged[0]?.meta.changes) || !(charged[1]?.meta.changes)) {
            if (charged[0]?.meta.changes) {
              await this.env.DB.prepare(
                "UPDATE users SET storage_used_bytes = MAX(0, storage_used_bytes - ?) WHERE id = ?",
              ).bind(rendered.size_bytes, metadata!.userId).run();
            }
            await this.env.RECORDINGS.delete(rendered.key);
            if (await this.recordingExists(metadata!.recordingId)) await this.fail(versionId, "quota_exceeded");
            return { status: "failed", error: "quota_exceeded" };
          }
          return { status: "ready", size_bytes: rendered.size_bytes };
        },
      );
      await step.do("cleanup-work", { retries: { limit: 2, delay: "5 seconds", backoff: "exponential" } }, async () => {
        await this.cleanWork(workPrefix);
        return true;
      });
      return finalized;
    } catch (error) {
      const code = stage === "prepare" ? "prepare_failed" : stage === "transcribe" ? "transcribe_failed" : "render_failed";
      console.error("Media workflow failed", code, error);
      return step.do("failure-cleanup", { retries: { limit: 2, delay: "5 seconds", backoff: "exponential" } }, async () => {
        const current = metadata ? await this.env.DB.prepare(
          "SELECT status, r2_key, size_bytes FROM recording_versions WHERE id = ? AND user_id = ?",
        ).bind(versionId, metadata.userId).first<{ status: string; r2_key: string | null; size_bytes: number }>() : null;
        if (current?.status === "ready") {
          if (outputKey && outputKey !== current.r2_key) await this.env.RECORDINGS.delete(outputKey);
          await this.cleanWork(workPrefix);
          return { status: "ready", size_bytes: current.size_bytes };
        }
        const ownOutputKey = metadata ? outputKeyFor(metadata) : outputKey;
        if (ownOutputKey && ownOutputKey !== current?.r2_key) await this.env.RECORDINGS.delete(ownOutputKey);
        if (!metadata || await this.recordingExists(metadata.recordingId)) await this.fail(versionId, code);
        await this.cleanWork(workPrefix);
        return { status: "failed", error: code };
      });
    }
  }

  private async recordingExists(id: string): Promise<boolean> {
    return !!(await this.env.DB.prepare("SELECT id FROM recordings WHERE id = ?").bind(id).first());
  }

  private async stop(metadata: Metadata, prefix: string) {
    await this.env.RECORDINGS.delete(outputKeyFor(metadata));
    await this.env.RECORDINGS.delete(
      `users/${metadata.userId}/recordings/${metadata.recordingId}/transcript.json`,
    );
    await this.cleanWork(prefix);
    await this.env.DB.prepare("DELETE FROM recording_versions WHERE id = ? AND user_id = ?")
      .bind(metadata.versionId, metadata.userId).run();
    return { status: "stopped" };
  }

  private async fail(id: string, error: string) {
    await this.env.DB.prepare(
      "UPDATE recording_versions SET status = 'failed', error = ?, updated_at = ? WHERE id = ? AND status IN ('queued', 'processing')",
    ).bind(error, Date.now(), id).run();
  }

  private async cleanWork(prefix: string) {
    try {
      let cursor: string | undefined;
      do {
        const page = await this.env.RECORDINGS.list({ prefix, cursor });
        if (page.objects.length) await this.env.RECORDINGS.delete(page.objects.map((object) => object.key));
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
    } catch (error) {
      console.error("Unable to remove media work files", error);
    }
  }
}

export default {
  async fetch() {
    return new Response("Not found", { status: 404 });
  },
};
