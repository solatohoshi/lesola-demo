import { HttpError } from "./http.js";
import sharp, { type Metadata } from "sharp";
import { env } from "../config/env.js";

const imageSignatures: Record<string, { extension: string; matches: (data: Buffer) => boolean }> = {
  "image/jpeg": { extension: "jpg", matches: (data) => data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff },
  "image/png": { extension: "png", matches: (data) => data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  "image/webp": { extension: "webp", matches: (data) => data.length >= 12 && data.subarray(0, 4).toString("ascii") === "RIFF" && data.subarray(8, 12).toString("ascii") === "WEBP" },
  "image/gif": { extension: "gif", matches: (data) => data.length >= 6 && ["GIF87a", "GIF89a"].includes(data.subarray(0, 6).toString("ascii")) }
};

export const acceptedImageContentTypes = Object.keys(imageSignatures);

export async function validateImageUpload(body: unknown, rawContentType?: string) {
  const contentType = rawContentType?.split(";")[0].trim().toLowerCase() ?? "";
  const signature = imageSignatures[contentType];
  if (!signature || !Buffer.isBuffer(body) || body.length === 0 || !signature.matches(body)) {
    throw new HttpError(400, "Upload a valid JPEG, PNG, WebP, or GIF image whose contents match its Content-Type.");
  }
  if (body.length > env.IMAGE_UPLOAD_MAX_BYTES) {
    throw new HttpError(413, `Images must be ${Math.floor(env.IMAGE_UPLOAD_MAX_BYTES / 1024 / 1024)} MB or smaller.`);
  }

  let metadata: Metadata;
  try {
    metadata = await sharp(body, {
      animated: true,
      limitInputPixels: env.IMAGE_UPLOAD_MAX_PIXELS
    }).metadata();
  } catch {
    throw new HttpError(400, "The uploaded image could not be decoded safely.");
  }

  const width = metadata.width ?? 0;
  const height = metadata.pageHeight ?? metadata.height ?? 0;
  const frameCount = metadata.pages ?? 1;
  if (!width || !height) throw new HttpError(400, "The uploaded image has invalid dimensions.");
  if (width > env.IMAGE_UPLOAD_MAX_WIDTH || height > env.IMAGE_UPLOAD_MAX_HEIGHT) {
    throw new HttpError(413, `Images may be at most ${env.IMAGE_UPLOAD_MAX_WIDTH}×${env.IMAGE_UPLOAD_MAX_HEIGHT} pixels.`);
  }
  if (width * height > env.IMAGE_UPLOAD_MAX_PIXELS) {
    throw new HttpError(413, `Images may contain at most ${env.IMAGE_UPLOAD_MAX_PIXELS.toLocaleString()} pixels.`);
  }
  if (frameCount > env.IMAGE_UPLOAD_MAX_FRAMES) {
    throw new HttpError(413, `Animated images may contain at most ${env.IMAGE_UPLOAD_MAX_FRAMES} frames.`);
  }

  return { data: body, extension: signature.extension, contentType, width, height, frameCount };
}
