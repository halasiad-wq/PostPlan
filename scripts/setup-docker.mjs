import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
try {
  await writeFile(
    ".env.docker",
    `# Private local Docker settings. Do not commit.\nPOSTGRES_PASSWORD=${randomBytes(24).toString("hex")}\nINTERNAL_API_TOKEN=${randomBytes(32).toString("hex")}\nS3_ACCESS_KEY_ID=postplanlocal\nS3_SECRET_ACCESS_KEY=${randomBytes(32).toString("hex")}\n`,
    { flag: "wx", mode: 0o600 },
  );
  console.log("Created .env.docker with generated local credentials.");
} catch (e) {
  if (e.code === "EEXIST")
    console.log(".env.docker already exists; its credentials were preserved.");
  else throw e;
}
