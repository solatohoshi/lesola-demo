import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { createRateLimitStore } from "../config/rate-limit-store.js";

export const limiter = (name: string, max: number, windowMs: number, message: string, authenticated = true) => rateLimit({
  windowMs,
  max,
  standardHeaders: true,
  legacyHeaders: false,
  store: createRateLimitStore(name),
  skip: () => process.env.NODE_ENV === "test",
  keyGenerator: (req) => authenticated && req.user?.id ? `user:${req.user.id}` : `ip:${ipKeyGenerator(req.ip ?? "unknown")}`,
  message: { error: message }
});

export const generalLimiter = limiter("general", 300, 15 * 60 * 1000, "Too many requests. Try again later.", false);
export const authLimiter = limiter("auth", 20, 15 * 60 * 1000, "Too many login attempts, please try again later.", false);
export const extractionLimiter = limiter("extraction", 10, 15 * 60 * 1000, "Too many metadata extraction requests. Try again later.");
export const uploadLimiter = limiter("upload", 20, 60 * 60 * 1000, "Too many image uploads. Try again later.");
export const submissionLimiter = limiter("submission", 10, 24 * 60 * 60 * 1000, "Too many catalog submissions. Try again tomorrow.");
export const communityWriteLimiter = limiter("community", 60, 15 * 60 * 1000, "Too many community updates. Slow down and try again.");
export const interactionLimiter = limiter("interaction", 120, 15 * 60 * 1000, "Too many account actions. Slow down and try again.");
export const reportLimiter = limiter("report", 10, 60 * 60 * 1000, "Too many reports. Try again later.");
export const analyticsLimiter = limiter("analytics", 30, 15 * 60 * 1000, "Too many analytics updates. Try again later.", false);
