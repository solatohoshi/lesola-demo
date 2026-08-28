import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { HttpError } from "./http.js";
import type { validateImageUpload } from "./image-upload.js";
import { publicUploadUrl, uploadsRoot } from "./uploads.js";

type ValidatedUpload = Awaited<ReturnType<typeof validateImageUpload>>;
type UploadFolder = "groups" | "news";

export async function storeImageUpload(ownerId: string, folder: UploadFolder, upload: ValidatedUpload) {
  const fileName = `${randomUUID()}.${upload.extension}`;
  const asset = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${ownerId}))::text AS "lock"`;
    const [daily, total] = await Promise.all([
      tx.uploadAsset.aggregate({
        where: { ownerId, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
        _sum: { byteSize: true }
      }),
      tx.uploadAsset.aggregate({ where: { ownerId }, _sum: { byteSize: true } })
    ]);
    if ((daily._sum.byteSize ?? 0) + upload.data.length > env.IMAGE_UPLOAD_DAILY_BYTES_PER_USER) {
      throw new HttpError(413, "Your 24-hour image upload quota has been reached.");
    }
    if ((total._sum.byteSize ?? 0) + upload.data.length > env.IMAGE_UPLOAD_TOTAL_BYTES_PER_USER) {
      throw new HttpError(413, "Your total image storage quota has been reached.");
    }
    return tx.uploadAsset.create({
      data: {
        ownerId,
        folder,
        fileName,
        contentType: upload.contentType,
        byteSize: upload.data.length,
        width: upload.width,
        height: upload.height,
        frameCount: upload.frameCount
      }
    });
  });

  try {
    const directory = path.join(uploadsRoot, folder);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, fileName), upload.data, { flag: "wx", mode: 0o600 });
  } catch (error) {
    await prisma.uploadAsset.delete({ where: { id: asset.id } }).catch(() => undefined);
    throw error;
  }

  return { asset, url: publicUploadUrl(folder, fileName) };
}
