import "dotenv/config";
import { z } from "zod";

const optionalEnv = (schema: z.ZodString) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  CORS_ORIGIN: z.string().default("http://localhost:5173,http://localhost:5174"),
  // Public base URL of the frontend, used to build password-reset links.
  APP_URL: z.string().url().default("http://localhost:5173"),
  UPLOADS_DIR: z.string().min(1).default("uploads"),
  // Supplied automatically when a Railway volume is attached. The upload
  // helper prefers this exact mount path over a potentially stale manual path.
  RAILWAY_VOLUME_MOUNT_PATH: optionalEnv(z.string().min(1)),
  PUBLIC_UPLOAD_BASE_URL: z.string().url().default("http://localhost:4000/uploads/"),
  RATE_LIMIT_REDIS_URL: optionalEnv(z.string().url()),
  IMAGE_UPLOAD_MAX_BYTES: z.coerce.number().int().min(1024).max(20 * 1024 * 1024).default(5 * 1024 * 1024),
  IMAGE_UPLOAD_MAX_WIDTH: z.coerce.number().int().min(64).max(20000).default(6000),
  IMAGE_UPLOAD_MAX_HEIGHT: z.coerce.number().int().min(64).max(20000).default(6000),
  IMAGE_UPLOAD_MAX_PIXELS: z.coerce.number().int().min(4096).max(100_000_000).default(24_000_000),
  IMAGE_UPLOAD_MAX_FRAMES: z.coerce.number().int().min(1).max(1000).default(60),
  IMAGE_UPLOAD_DAILY_BYTES_PER_USER: z.coerce.number().int().min(1024).default(50 * 1024 * 1024),
  IMAGE_UPLOAD_TOTAL_BYTES_PER_USER: z.coerce.number().int().min(1024).default(250 * 1024 * 1024),
  // Resend is optional in development, where links are returned to the client.
  RESEND_API_KEY: optionalEnv(z.string().min(1)),
  EMAIL_FROM: optionalEnv(z.string().min(3)),
  METRICS_TOKEN: optionalEnv(z.string().min(24)),
  ERROR_REPORTING_WEBHOOK_URL: optionalEnv(z.string().url()),
  OUTBOX_POLL_MS: z.coerce.number().int().min(1000).max(300000).default(5000),
  OUTBOX_BATCH_SIZE: z.coerce.number().int().min(1).max(500).default(25)
}).superRefine((value, ctx) => {
  if (value.NODE_ENV !== "production") return;
  if (!value.RESEND_API_KEY) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["RESEND_API_KEY"], message: "RESEND_API_KEY is required in production" });
  }
  if (!value.EMAIL_FROM) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["EMAIL_FROM"], message: "EMAIL_FROM is required in production" });
  }
  if (!value.PUBLIC_UPLOAD_BASE_URL.startsWith("https://")) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["PUBLIC_UPLOAD_BASE_URL"], message: "PUBLIC_UPLOAD_BASE_URL must use HTTPS in production" });
  }
  if (!value.METRICS_TOKEN) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["METRICS_TOKEN"], message: "METRICS_TOKEN is required in production" });
  }
  if (value.ERROR_REPORTING_WEBHOOK_URL && !value.ERROR_REPORTING_WEBHOOK_URL.startsWith("https://")) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["ERROR_REPORTING_WEBHOOK_URL"], message: "ERROR_REPORTING_WEBHOOK_URL must use HTTPS in production" });
  }
});

export const env = envSchema.parse(process.env);
