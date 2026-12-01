import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { randomUUID } from "node:crypto";
import { workerSource } from "./pwa-worker.ts";
function pwa(): Plugin {
  const version = randomUUID();
  return {
    name: "postplan-pwa",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] === "/sw.js") {
          res.setHeader("Content-Type", "application/javascript");
          res.setHeader("Cache-Control", "no-store");
          res.setHeader("Service-Worker-Allowed", "/");
          res.end(workerSource("development"));
        } else next();
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: workerSource(version),
      });
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ version }),
      });
    },
  };
}
export default defineConfig({
  plugins: [react(), tailwindcss(), pwa()],
  server: {
    host: "127.0.0.1",
    port: 3000,
    strictPort: true,
    proxy: {
      "/api": {
        target: process.env.POSTPLAN_BACKEND_URL || "http://127.0.0.1:8081",
        changeOrigin: false,
        configure(proxy) {
          proxy.on("proxyReq", (out, req) => {
            out.setHeader(
              "x-postplan-service",
              process.env.INTERNAL_API_TOKEN || "",
            );
            out.setHeader("x-postplan-original-host", req.headers.host || "");
            out.removeHeader("x-forwarded-for");
          });
        },
      },
    },
  },
  build: { sourcemap: false, chunkSizeWarningLimit: 550 },
});
