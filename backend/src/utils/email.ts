import { env } from "../config/env.js";
import { HttpError } from "./http.js";

type EmailMessage = { to: string; subject: string; text: string };

export async function sendEmail(message: EmailMessage) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    if (env.NODE_ENV === "production") {
      throw new HttpError(503, "Email delivery is not configured");
    }
    // Development links are returned by the relevant API endpoint. Never put
    // bearer links or one-time tokens in logs, even outside production.
    console.info(`[email:development] prepared ${message.subject} for ${message.to}`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [message.to], subject: message.subject, text: message.text })
  });

  if (!response.ok) {
    console.error("Email delivery failed", await response.text());
    throw new HttpError(503, "Unable to send email right now. Please try again.");
  }
}
