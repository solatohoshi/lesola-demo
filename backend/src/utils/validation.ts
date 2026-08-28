import { z } from "zod";

export const httpUrlSchema = z.string().trim().max(2048).url().superRefine((value, ctx) => {
  const protocol = new URL(value).protocol;
  if (protocol !== "http:" && protocol !== "https:") {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "URL must use HTTP or HTTPS" });
  }
});

export const optionalNullableHttpUrlSchema = httpUrlSchema.nullable().optional();
