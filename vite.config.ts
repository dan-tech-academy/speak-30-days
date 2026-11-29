import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { mediaContainer, mediaWorker } from "./media/cloudflare.config.ts";
import { mediaEnabled } from "./lib/media-config.ts";

export default defineConfig({
  plugins: [
    vinext(),
    cloudflare({
      // CF_REMOTE_BINDINGS=0 keeps local dev fully offline (Workers AI calls then fail gracefully).
      remoteBindings: process.env.CF_REMOTE_BINDINGS !== "0",
      ...(mediaEnabled ? {
        config: (config) => ({
          ...config,
          containers: [
            ...(config.containers ?? []),
            {
              ...mediaContainer,
              image: { dockerfile: "./media/container/Dockerfile", buildContext: "./media" },
            },
          ],
        }),
        auxiliaryWorkers: [{
          config: {
            ...mediaWorker,
            entrypoint: "./media/src/index.ts",
            exports: {
              ...mediaWorker.exports,
              MediaContainer: {
                type: "durable-object",
                storage: "sqlite",
                container: mediaContainer.name,
              },
            },
          },
        }],
      } : {}),
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
