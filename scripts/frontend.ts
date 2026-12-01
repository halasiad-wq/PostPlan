import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const directory = path.resolve(process.env.FRONTEND_DIST || "frontend/dist");
const port = Number(process.env.PORT || 3000),
  host = process.env.HOST || "127.0.0.1";
const backend = new URL(
  process.env.POSTPLAN_BACKEND_URL || "http://127.0.0.1:8081",
);
if (
  !["127.0.0.1", "localhost", "backend", "[::1]"].includes(backend.hostname) ||
  backend.protocol !== "http:"
)
  throw new Error("Use a local private backend.");
if (!process.env.INTERNAL_API_TOKEN)
  throw new Error("INTERNAL_API_TOKEN is required for the private gateway.");
if (!fs.existsSync(path.join(directory, "index.html")))
  throw new Error("Build the frontend first: npm run build.");
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
};
const server = http.createServer((req, res) => {
  const rawPath = req.url || "/";
  // An origin-form URL is required; absolute/protocol-relative URLs must never
  // change the fixed private upstream or receive internal credentials.
  if (
    !rawPath.startsWith("/") ||
    rawPath.startsWith("//") ||
    rawPath.includes("\\")
  ) {
    res.writeHead(400).end("Invalid request target");
    return;
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  );
  let pathname: string;
  try {
    pathname = decodeURIComponent(
      new URL(req.url || "/", "http://localhost").pathname,
    );
  } catch {
    res.writeHead(400).end("Bad path");
    return;
  }
  if (pathname === "/health") {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ status: "ok", service: "frontend" }));
    return;
  }
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    if (Number(req.headers["content-length"] || 0) > 6 * 1024 * 1024) {
      res.writeHead(413).end();
      return;
    }
    const headers = {
      ...req.headers,
      "x-postplan-service": process.env.INTERNAL_API_TOKEN,
      "x-postplan-original-host": req.headers.host || "",
    };
    delete headers["x-forwarded-for"];
    delete headers["x-forwarded-host"];
    delete headers["x-forwarded-proto"];
    delete headers["connection"];
    const destination = new URL(backend.href);
    const route = new URL(rawPath, "http://localhost");
    destination.pathname = route.pathname;
    destination.search = route.search;
    const upstream = http.request(
      destination,
      { method: req.method, headers, timeout: 20000 },
      (r) => {
        res.writeHead(r.statusCode || 502, {
          ...r.headers,
          "Cache-Control": "no-store",
        });
        r.pipe(res);
      },
    );
    upstream.on("timeout", () => upstream.destroy());
    upstream.on("error", () => {
      if (!res.headersSent)
        res.writeHead(502, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
      res.end(
        JSON.stringify({
          error: {
            message:
              "The local backend is unavailable. Start the server and try again.",
          },
        }),
      );
    });
    req.on("aborted", () => upstream.destroy());
    req.pipe(upstream);
    return;
  }
  if (!["GET", "HEAD"].includes(req.method || "")) {
    res.writeHead(405).end();
    return;
  }
  const requested = path.resolve(directory, "." + pathname);
  if (!requested.startsWith(directory + path.sep) && requested !== directory) {
    res.writeHead(403).end();
    return;
  }
  let file = requested;
  try {
    if (!fs.statSync(file).isFile()) throw new Error();
  } catch {
    if (!path.extname(pathname)) file = path.join(directory, "index.html");
    else {
      res.writeHead(404).end("Not found");
      return;
    }
  }
  res.setHeader(
    "Content-Type",
    types[path.extname(file)] || "application/octet-stream",
  );
  res.setHeader(
    "Cache-Control",
    file.includes(path.sep + "assets" + path.sep)
      ? "public, max-age=31536000, immutable"
      : "no-store",
  );
  if (path.basename(file) === "sw.js")
    res.setHeader("Service-Worker-Allowed", "/");
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  fs.createReadStream(file)
    .on("error", () => res.destroy())
    .pipe(res);
});
server.requestTimeout = 30000;
server.listen(port, host, () =>
  console.log(`PostPlan frontend ready at http://localhost:${port}`),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.close(() => process.exit(0)));
