import { bindings, defineConfig, defineContainer, defineWorker, exports } from "cf/config";

const environment = process.env.APP_ENV || "production";
const localD1Id = "00000000-0000-4000-8000-000000000001";
const productionD1Id = "f8a34a5f-636f-4873-bd06-c75fb10e75a5";

export const mediaContainer = defineContainer({
  name: "speak-30-days-media",
  image: { dockerfile: "./container/Dockerfile" },
  instanceType: "standard-1",
  maxInstances: 5,
});

export const mediaWorker = defineWorker({
  name: "speak-30-days-media",
  entrypoint: "./src/index.ts",
  compatibilityDate: "2026-11-24",
  compatibilityFlags: ["nodejs_compat"],
  env: {
    DB: bindings.d1({
      name: "speak-30-days",
      id: environment === "development" ? localD1Id : productionD1Id,
    }),
    RECORDINGS: bindings.r2({ name: "speak-30-days-recordings" }),
    AI: bindings.ai({ dev: { remote: true } }),
    MEDIA_CONTAINER: bindings.durableObject({
      worker: "speak-30-days-media",
      exportName: "MediaContainer",
    }),
  },
  exports: {
    CleanRecordingWorkflow: exports.workflow({ name: "speak-30-days-clean" }),
    MediaContainer: exports.durableObject({ storage: "sqlite", container: mediaContainer }),
  },
});

export default defineConfig({ worker: mediaWorker, containers: [mediaContainer] });
