import sharp from "sharp";
import fs from "node:fs/promises";
const source = await fs.readFile("frontend/public/icon.svg");
for (const [size, file] of [
  [192, "icon-192.png"],
  [512, "icon-512.png"],
  [180, "apple-touch-icon.png"],
])
  await sharp(source)
    .resize(size, size)
    .png()
    .toFile("frontend/public/" + file);
const icon = await sharp(source).resize(350, 350).png().toBuffer();
await sharp({
  create: { width: 512, height: 512, channels: 4, background: "#5451d6" },
})
  .composite([{ input: icon, gravity: "center" }])
  .png()
  .toFile("frontend/public/icon-maskable.png");
