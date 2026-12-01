import fs from "node:fs/promises";
import path from "node:path";
const dictionary = await fs.readFile("frontend/src/i18n.tsx", "utf8");
const keys = new Set(
  [
    ...dictionary.matchAll(
      /(?:^|\n)\s*(?:"([^"]+)"|'([^']+)'|([A-Za-z_]+))\s*:/g,
    ),
  ].map((m) => m[1] || m[2] || m[3]),
);
async function files(dir) {
  return (
    await Promise.all(
      (await fs.readdir(dir, { withFileTypes: true })).map(async (f) =>
        f.isDirectory()
          ? files(path.join(dir, f.name))
          : path.join(dir, f.name),
      ),
    )
  ).flat();
}
const missing = new Set();
for (const file of await files("frontend/src"))
  if (/\.tsx?$/.test(file))
    for (const m of (await fs.readFile(file, "utf8")).matchAll(
      /\bt\(["']([^"']+)["']\)/g,
    ))
      if (!keys.has(m[1])) missing.add(m[1]);
if (missing.size) {
  console.error("Missing translations:", [...missing].join(", "));
  process.exitCode = 1;
} else
  console.log("All literal interface translation keys have Arabic entries.");
