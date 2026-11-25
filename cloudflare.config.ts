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
      POLAR_SERVER: bindings.text(process.env.POLAR_SERVER ?? (environment === "production" ? "" : "sandbox")),
      POLAR_PRODUCT_MONTHLY_ID: bindings.text(process.env.POLAR_PRODUCT_MONTHLY_ID || ""),
      POLAR_PRODUCT_YEARLY_ID: bindings.text(process.env.POLAR_PRODUCT_YEARLY_ID || ""),
      SEPAY_WEBHOOK_SECRET: bindings.secret(),
      VIETQR_BANK_ID: bindings.text(process.env.VIETQR_BANK_ID || ""),
      VIETQR_ACCOUNT_NUMBER: bindings.text(process.env.VIETQR_ACCOUNT_NUMBER || ""),
      VIETQR_ACCOUNT_NAME: bindings.text(process.env.VIETQR_ACCOUNT_NAME || ""),
      EMAIL: bindings.sendEmail(),
      EMAIL_FROM: bindings.text(process.env.EMAIL_FROM || "Speak 30 Days <noreply@speak.dantech.app>"),
      APP_ENV: bindings.text(environment),
    },
  }),
});
