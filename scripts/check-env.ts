import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
process.env.DATABASE_URL ||=
  "postgresql://postplan:placeholder@127.0.0.1:55446/postgres";
await import("../backend/src/config");
console.log(
  "Environment configuration is valid. No secret values were printed.",
);
