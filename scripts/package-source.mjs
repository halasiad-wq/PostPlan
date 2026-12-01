import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
import { createHash } from "node:crypto";
const root = process.cwd();
for (const file of [
  "package.json",
  "backend/package.json",
  "frontend/package.json",
  "package-lock.json",
])
  JSON.parse(await fs.readFile(file, "utf8"));
const allowed = new Set([
  "backend",
  "frontend",
  "scripts",
  "tests",
  "docs",
  "deliverables",
  ".github",
  "package.json",
  "package-lock.json",
  "README.md",
  "Dockerfile",
  "docker-compose.yml",
  ".dockerignore",
  ".gitignore",
  ".env.example",
  "implementation-plan.md",
  "test-results.md",
]);
const excluded = new Set([
  "node_modules",
  "dist",
  ".git",
  ".data",
  ".work",
  "test-results",
  "artifacts",
]);
const files = [];
async function walk(dir, relative = "") {
  for (const item of (await fs.readdir(dir, { withFileTypes: true })).sort(
    (a, b) => a.name.localeCompare(b.name),
  )) {
    if (!relative && !allowed.has(item.name)) continue;
    if (excluded.has(item.name) || item.isSymbolicLink()) continue;
    if (item.name.startsWith(".env") && item.name !== ".env.example") continue;
    const rel = relative ? relative + "/" + item.name : item.name;
    if (item.isDirectory()) await walk(path.join(dir, item.name), rel);
    else if (item.isFile()) files.push(rel);
  }
}
for (const file of [
  "deliverables/submission/Presentation.pptx",
  "deliverables/submission/Final_Project_Report.pdf",
])
  await fs.access(file);
await walk(root);
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let n = i;
  for (let j = 0; j < 8; j++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc = (bytes) => {
  let n = 0xffffffff;
  for (const b of bytes) n = crcTable[(n ^ b) & 255] ^ (n >>> 8);
  return (n ^ 0xffffffff) >>> 0;
};
const locals = [],
  central = [],
  manifest = [];
let offset = 0;
for (const file of files) {
  const data = await fs.readFile(file),
    name = Buffer.from(file),
    packed = zlib.deflateRawSync(data, { level: 9 }),
    sum = crc(data);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x800, 6);
  local.writeUInt16LE(8, 8);
  local.writeUInt16LE(0x5821, 12);
  local.writeUInt32LE(sum, 14);
  local.writeUInt32LE(packed.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26);
  locals.push(local, name, packed);
  const c = Buffer.alloc(46);
  c.writeUInt32LE(0x02014b50, 0);
  c.writeUInt16LE(20, 4);
  c.writeUInt16LE(20, 6);
  c.writeUInt16LE(0x800, 8);
  c.writeUInt16LE(8, 10);
  c.writeUInt16LE(0x5821, 14);
  c.writeUInt32LE(sum, 16);
  c.writeUInt32LE(packed.length, 20);
  c.writeUInt32LE(data.length, 24);
  c.writeUInt16LE(name.length, 28);
  c.writeUInt32LE(offset, 42);
  central.push(c, name);
  offset += 30 + name.length + packed.length;
  manifest.push({
    path: file,
    bytes: data.length,
    sha256: createHash("sha256").update(data).digest("hex"),
  });
}
const directory = Buffer.concat(central),
  end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(directory.length, 12);
end.writeUInt32LE(offset, 16);
const zip = Buffer.concat([...locals, directory, end]);
await fs.mkdir("artifacts", { recursive: true });
await fs.writeFile("artifacts/PostPlan_Source.zip", zip);
const hash = createHash("sha256").update(zip).digest("hex");
await fs.writeFile(
  "artifacts/PostPlan_Source.sha256.txt",
  hash + "  PostPlan_Source.zip\n",
);
await fs.mkdir(".work", { recursive: true });
await fs.writeFile(
  ".work/package-manifest.json",
  JSON.stringify(manifest, null, 2),
);
console.log(
  `Packaged ${files.length} files (${(zip.length / 1048576).toFixed(1)} MB). Dependencies, runtime data, personal environments and Git metadata are excluded.`,
);
