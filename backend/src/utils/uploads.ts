import { constants } from "node:fs";
import { access, mkdir } from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";

// Railway exposes the actual attached-volume path at runtime. Prefer it so an
// outdated UPLOADS_DIR value cannot silently put uploads on ephemeral storage.
export const uploadsRoot = path.resolve(env.RAILWAY_VOLUME_MOUNT_PATH ?? env.UPLOADS_DIR);

export async function ensureUploadsStorageReady() {
  await mkdir(uploadsRoot, { recursive: true });
  await access(uploadsRoot, constants.R_OK | constants.W_OK | constants.X_OK);
}

export function publicUploadUrl(folder: "groups" | "news", fileName: string) {
  const base = env.PUBLIC_UPLOAD_BASE_URL.endsWith("/")
    ? env.PUBLIC_UPLOAD_BASE_URL
    : `${env.PUBLIC_UPLOAD_BASE_URL}/`;
  return new URL(`${folder}/${encodeURIComponent(fileName)}`, base).toString();
}
