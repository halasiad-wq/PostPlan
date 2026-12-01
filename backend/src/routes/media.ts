import { Router, raw } from "express";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import {
  S3Client,
  CreateBucketCommand,
  HeadBucketCommand,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { query, tx } from "../db";
import { config } from "../config";
import { HttpError } from "../errors";
import { uuid } from "../schemas";
import { writable } from "../auth";
import { audit, lockWorkspace, workspaceId } from "../workspace";
export const mediaRouter = Router();
let s3: S3Client | undefined;
function client() {
  if (process.env.STORAGE_DRIVER !== "s3") return null;
  if (!s3) {
    const endpoint = new URL(process.env.S3_ENDPOINT || "http://minio:9000");
    if (
      !["localhost", "127.0.0.1", "minio", "storage"].includes(
        endpoint.hostname,
      )
    )
      throw new HttpError(
        503,
        "The classroom bucket must use a local endpoint.",
      );
    if (!process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY)
      throw new HttpError(503, "Local bucket credentials are missing.");
    s3 = new S3Client({
      endpoint: endpoint.origin,
      region: process.env.S3_REGION || "us-east-1",
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
      },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      maxAttempts: 2,
    });
  }
  return s3;
}
export async function initializeBucket() {
  const store = client();
  if (!store) return;
  for (let i = 0; i < 30; i++) {
    try {
      await store.send(
        new HeadBucketCommand({
          Bucket: process.env.S3_BUCKET || "postplan-media",
        }),
      );
      return;
    } catch {
      try {
        await store.send(
          new CreateBucketCommand({
            Bucket: process.env.S3_BUCKET || "postplan-media",
          }),
        );
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 500));
      }
    }
  }
  throw new Error("The local image bucket did not become ready.");
}
async function put(key: string, bytes: Buffer) {
  const s = client();
  if (s)
    await s.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET || "postplan-media",
        Key: key,
        Body: bytes,
        ContentType: "image/webp",
      }),
    );
  else {
    const file = path.join(config.uploadDir, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes, { flag: "wx" });
  }
}
async function remove(key: string) {
  const s = client();
  if (s)
    await s.send(
      new DeleteObjectCommand({
        Bucket: process.env.S3_BUCKET || "postplan-media",
        Key: key,
      }),
    );
  else
    await unlink(path.join(config.uploadDir, key)).catch((e) => {
      if (e.code !== "ENOENT") throw e;
    });
}
mediaRouter.get("/", async (req, res) =>
  res.json(
    (
      await query(
        'SELECT id,original_name AS name,width,height,bytes,created_at AS "createdAt" FROM media_assets WHERE workspace_id=$1 ORDER BY created_at DESC',
        [workspaceId(req)],
      )
    ).rows,
  ),
);
mediaRouter.post(
  "/",
  raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" }),
  async (req, res) => {
    writable(req);
    if (!Buffer.isBuffer(req.body) || !req.body.length)
      throw new HttpError(400, "Choose a JPEG, PNG or WebP image.");
    let image: Buffer, info: sharp.OutputInfo;
    try {
      const pipeline = sharp(req.body, {
        limitInputPixels: 25000000,
        animated: false,
      });
      const meta = await pipeline.metadata();
      if (
        !["jpeg", "png", "webp"].includes(meta.format || "") ||
        (meta.pages || 1) > 1
      )
        throw new Error();
      const result = await pipeline
        .resize({
          width: 1800,
          height: 1800,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      image = result.data;
      info = result.info;
    } catch {
      throw new HttpError(
        400,
        "The file must be a valid still JPEG, PNG or WebP image.",
      );
    }
    if (image.length > 2 * 1024 * 1024)
      throw new HttpError(413, "The processed image is too large.");
    const id = randomUUID(),
      wid = workspaceId(req),
      key = `workspaces/${wid}/${id}.webp`;
    let stored = false;
    try {
      await tx(async (c) => {
        await lockWorkspace(c, req);
        const count = Number(
          (
            await c.query(
              "SELECT count(*) FROM media_assets WHERE workspace_id=$1",
              [wid],
            )
          ).rows[0].count,
        );
        if (count >= 100)
          throw new HttpError(
            403,
            "Remove unused media before uploading more images.",
          );
        await put(key, image);
        stored = true;
        const name = String(req.headers["x-file-name"] || "Image")
          .replace(/[\r\n]/g, "")
          .slice(0, 100);
        await c.query(
          "INSERT INTO media_assets(id,workspace_id,uploaded_by,object_key,original_name,width,height,bytes) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
          [
            id,
            wid,
            req.user!.id,
            key,
            name,
            info.width,
            info.height,
            image.length,
          ],
        );
        await audit(c, wid, req.user!.id, "Image uploaded", name);
      });
    } catch (e) {
      if (stored) await remove(key).catch(() => {});
      throw e;
    }
    res.status(201).json({
      id,
      width: info.width,
      height: info.height,
      bytes: image.length,
    });
  },
);
mediaRouter.get("/:id", async (req, res) => {
  const row = (
    await query("SELECT * FROM media_assets WHERE id=$1 AND workspace_id=$2", [
      uuid.parse(req.params.id),
      workspaceId(req),
    ])
  ).rows[0];
  if (!row) throw new HttpError(404, "Image not found.");
  try {
    let bytes: Buffer;
    const s = client();
    if (s) {
      const result = await s.send(
        new GetObjectCommand({
          Bucket: process.env.S3_BUCKET || "postplan-media",
          Key: row.object_key,
        }),
      );
      if (!result.Body) throw new Error();
      bytes = Buffer.from(await result.Body.transformToByteArray());
    } else bytes = await readFile(path.join(config.uploadDir, row.object_key));
    res.type("image/webp").set("Cache-Control", "no-store").send(bytes);
  } catch {
    throw new HttpError(404, "Image not found.");
  }
});
mediaRouter.delete("/:id", async (req, res) => {
  writable(req);
  const row = await tx(async (c) => {
    await lockWorkspace(c, req);
    const r = (
      await c.query(
        "SELECT * FROM media_assets WHERE id=$1 AND workspace_id=$2 FOR UPDATE",
        [uuid.parse(req.params.id), workspaceId(req)],
      )
    ).rows[0];
    if (!r) throw new HttpError(404, "Image not found.");
    if (
      (await c.query("SELECT 1 FROM posts WHERE media_id=$1", [r.id])).rowCount
    )
      throw new HttpError(409, "Remove this image from its posts first.");
    await c.query("DELETE FROM media_assets WHERE id=$1", [r.id]);
    await audit(
      c,
      workspaceId(req),
      req.user!.id,
      "Image removed",
      r.original_name,
    );
    return r;
  });
  await remove(row.object_key).catch(() =>
    console.error("Unused media cleanup requires a retry."),
  );
  res.status(204).end();
});
