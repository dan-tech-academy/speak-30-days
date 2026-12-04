import { bindings, defineConfig, defineWorker } from "cf/config";
import { environment, mediaEnabled } from "./lib/media-config.ts";

const localD1Id = "00000000-0000-4000-8000-000000000001";
const productionD1Id = "f8a34a5f-636f-4873-bd06-c75fb10e75a5";

export default defineConfig({
  worker: defineWorker({
    name: "speak-30-days",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-11-24",
    compatibilityFlags: ["nodejs_compat"],
    // The production address, where the Polar and SePay webhooks point. workers.dev stays on as well.
    domains: ["30speaks.app"],
    workersDev: true,
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    observability: {
      enabled: true,
      redactQueryString: true,
      logs: { enabled: true, headSamplingRate: 1, invocationLogs: true, persist: true },
      traces: { enabled: true, headSamplingRate: 0.1, persist: true },
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({
        name: "speak-30-days",
        id: environment === "development" ? localD1Id : productionD1Id,
      }),
      RECORDINGS: bindings.r2({ name: "speak-30-days-recordings" }),
      AI: bindings.ai({ dev: { remote: true } }),
      ...(mediaEnabled ? { MEDIA_WORKFLOW: bindings.workflow({
        name: "speak-30-days-clean",
        worker: "speak-30-days-media",
        exportName: "CleanRecordingWorkflow",
      }) } : {}),
      ANTHROPIC_API_KEY: bindings.secret(),
      ANTHROPIC_MODEL: bindings.text("claude-opus-5-5"),
      POLAR_ACCESS_TOKEN: bindings.secret(),
      POLAR_WEBHOOK_SECRET: bindings.secret(),
      POLAR_SERVER: bindings.text(process.env.POLAR_SERVER ?? (environment === "production" ? "production" : "sandbox")),
      POLAR_PRODUCT_MONTHLY_ID: bindings.secret(),
      POLAR_PRODUCT_YEARLY_ID: bindings.secret(),
      SEPAY_WEBHOOK_SECRET: bindings.secret(),
      // The account VietQR transfers go to. Not a secret, since every payment QR code shows it, and kept
      // here rather than on the dashboard, where a Text variable makes the next CI deploy stop on a conflict.
      // The bank is the code img.vietqr.io knows (MB Bank is MB, or its BIN 970422).
      VIETQR_BANK_ID: bindings.text("MB"),
      VIETQR_ACCOUNT_NUMBER: bindings.text("125236568"),
      VIETQR_ACCOUNT_NAME: bindings.text("TRAN HUU DANH"),
      EMAIL: bindings.sendEmail(),
      EMAIL_FROM: bindings.text(process.env.EMAIL_FROM || "30speaks.app <noreply@30speaks.app>"),
      // Replies go to an address Email Routing forwards, since noreply@ receives nothing.
      EMAIL_REPLY_TO: bindings.text(process.env.EMAIL_REPLY_TO || "30speaks.app <hello@30speaks.app>"),
      APP_ENV: bindings.text(environment),
      // Development only: a fixed clock and a stand-in visitor country (lib/clock.ts, lib/country.ts).
      ...(environment === "development" ? {
        DEV_NOW: bindings.text(process.env.DEV_NOW ?? "2026-11-29T18:48:00+07:00"),
        DEV_COUNTRY: bindings.text(process.env.DEV_COUNTRY ?? ""),
      } : {}),
    },
  }),
});
