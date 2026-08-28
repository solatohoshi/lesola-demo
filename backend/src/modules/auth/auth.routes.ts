import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { EmailVerificationPurpose, Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { requireAuth } from "../../middleware/auth.js";
import { signAccessToken } from "../../utils/auth.js";
import { asyncHandler, HttpError } from "../../utils/http.js";
import { sendEmail } from "../../utils/email.js";

export const authRouter = Router();

// Fields returned to the client for the signed-in user.
const userSelect = {
  id: true,
  email: true,
  emailVerifiedAt: true,
  displayName: true,
  bio: true,
  avatarUrl: true,
  profileBackgroundUrl: true,
  interests: true,
  isProfilePrivate: true,
  showActivity: true,
  role: true
} as const;

const emailSchema = z.string().trim().toLowerCase().email().max(254);
const CURRENT_TERMS_VERSION = "2026-08-14";
const CURRENT_PRIVACY_VERSION = "2026-08-22";

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .refine((value) => /[a-z]/.test(value), "Password must include a lowercase letter")
  .refine((value) => /[A-Z]/.test(value), "Password must include an uppercase letter")
  .refine((value) => /\d/.test(value), "Password must include a number")
  .refine((value) => /[^A-Za-z0-9\s]/.test(value), "Password must include a symbol")
  .refine((value) => !/\s/.test(value), "Password cannot contain spaces");

const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().trim().min(2).max(40),
  acceptedTerms: z.boolean().default(false).refine(
    (accepted) => accepted,
    "You must agree to the Terms of Use and confirm you have read the Privacy Policy."
  )
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1)
});

const RESET_TOKEN_TTL_MS = 1000 * 60 * 60; // 1 hour
const VERIFICATION_TOKEN_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

function unverifiedAccountResponse(message: string, emailDeliveryFailed = false) {
  return {
    ok: true as const,
    status: "verification_required" as const,
    verificationRequired: true as const,
    emailDeliveryFailed,
    message
  };
}

function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function recordCurrentLegalAcceptance(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: {
      termsAcceptedAt: new Date(),
      termsVersion: CURRENT_TERMS_VERSION,
      privacyVersion: CURRENT_PRIVACY_VERSION
    }
  });
}

async function createVerification(userId: string, purpose: EmailVerificationPurpose, pendingPasswordHash?: string) {
  await prisma.emailVerificationToken.deleteMany({ where: { userId, purpose } });
  const rawToken = randomBytes(32).toString("hex");
  await prisma.emailVerificationToken.create({
    data: {
      tokenHash: hashResetToken(rawToken),
      userId,
      purpose,
      pendingPasswordHash,
      expiresAt: new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS)
    }
  });
  return `${env.APP_URL}/verify-email?token=${rawToken}`;
}

async function deliverVerification(email: string, verificationUrl: string, purpose: EmailVerificationPurpose) {
  const changingPassword = purpose === EmailVerificationPurpose.PASSWORD_CHANGE;
  await sendEmail({
    to: email,
    subject: changingPassword ? "Confirm your LESOLA password change" : "Verify your LESOLA email address",
    text: changingPassword
      ? `A password change was requested for your LESOLA account. Confirm it here: ${verificationUrl}\n\nThis link expires in 24 hours. If you did not request this, you can ignore this email.`
      : `Welcome to LESOLA. Verify your email address to activate your account: ${verificationUrl}\n\nThis link expires in 24 hours.`
  });
}

async function deliverPasswordReset(email: string, resetUrl: string) {
  await sendEmail({
    to: email,
    subject: "Reset your LESOLA password",
    text: `A password reset was requested for your LESOLA account. Choose a new password here: ${resetUrl}\n\nThis link expires in one hour. If you did not request this, you can ignore this email.`
  });
}

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true, emailVerifiedAt: true }
    });

    if (existingUser?.emailVerifiedAt) {
      throw new HttpError(409, "An account with this email already exists. Sign in or reset your password.");
    }
    if (existingUser) {
      await recordCurrentLegalAcceptance(existingUser.id);
      res.status(202).json(unverifiedAccountResponse(
        "An account with this email has already been created but is not verified. Use Resend verification email below."
      ));
      return;
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    let user: Prisma.UserGetPayload<{ select: typeof userSelect }>;
    try {
      user = await prisma.user.create({
        data: {
          email: input.email,
          passwordHash,
          displayName: input.displayName,
          isProfilePrivate: false,
          showActivity: true,
          termsAcceptedAt: new Date(),
          termsVersion: CURRENT_TERMS_VERSION,
          privacyVersion: CURRENT_PRIVACY_VERSION
        },
        select: userSelect
      });
    } catch (error) {
      // A concurrent registration may win after the lookup above. Treat an
      // unverified duplicate exactly like a repeated registration request.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const concurrentUser = await prisma.user.findUnique({
          where: { email: input.email },
          select: { id: true, emailVerifiedAt: true }
        });
        if (concurrentUser && !concurrentUser.emailVerifiedAt) {
          await recordCurrentLegalAcceptance(concurrentUser.id);
          res.status(202).json(unverifiedAccountResponse(
            "An account with this email has already been created but is not verified. Use Resend verification email below."
          ));
          return;
        }
        if (concurrentUser?.emailVerifiedAt) {
          throw new HttpError(409, "An account with this email already exists. Sign in or reset your password.");
        }
      }
      throw error;
    }

    let verificationUrl: string;
    try {
      verificationUrl = await createVerification(user.id, EmailVerificationPurpose.REGISTRATION);
      await deliverVerification(user.email, verificationUrl, EmailVerificationPurpose.REGISTRATION);
    } catch (error) {
      console.error(JSON.stringify({
        level: "error",
        event: "registration_verification_delivery_failed",
        userId: user.id,
        message: error instanceof Error ? error.message : "Unknown email error"
      }));
      res.status(202).json(unverifiedAccountResponse(
        "Your account was created, but the verification email could not be sent. Use Resend verification email below to try again.",
        true
      ));
      return;
    }

    res.status(201).json({
      ok: true,
      status: "verification_sent",
      verificationRequired: true,
      emailDeliveryFailed: false,
      message: "Check your email to verify and activate your account.",
      ...(env.NODE_ENV === "production" ? {} : { verificationUrl })
    });
  })
);

authRouter.post(
  "/resend-verification",
  asyncHandler(async (req, res) => {
    const { email } = z.object({ email: emailSchema }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, emailVerifiedAt: true } });

    // Keep the response identical whether the account exists or is already verified.
    // This avoids disclosing which addresses are registered.
    const response: { ok: true; verificationUrl?: string } = { ok: true };
    if (user && !user.emailVerifiedAt) {
      const verificationUrl = await createVerification(user.id, EmailVerificationPurpose.REGISTRATION);
      await deliverVerification(user.email, verificationUrl, EmailVerificationPurpose.REGISTRATION);
      if (env.NODE_ENV !== "production") response.verificationUrl = verificationUrl;
    }

    res.json(response);
  })
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: input.email } });

    if (!user) {
      throw new HttpError(401, "Invalid email or password");
    }

    const passwordIsValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordIsValid) {
      throw new HttpError(401, "Invalid email or password");
    }

    if (!user.emailVerifiedAt) {
      throw new HttpError(403, "Verify your email address before signing in");
    }

    const token = signAccessToken({ userId: user.id, role: user.role, authVersion: user.authVersion });
    res.json({
      user: {
        id: user.id,
        email: user.email,
        emailVerifiedAt: user.emailVerifiedAt,
        displayName: user.displayName,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        profileBackgroundUrl: user.profileBackgroundUrl,
        interests: user.interests,
        isProfilePrivate: user.isProfilePrivate,
        showActivity: user.showActivity,
        role: user.role
      },
      token
    });
  })
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user });
  })
);

// Change password while signed in — requires the current password.
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema
});

authRouter.post(
  "/change-password",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = changePasswordSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      throw new HttpError(401, "Authentication required");
    }

    const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new HttpError(400, "Current password is incorrect");
    }

    const pendingPasswordHash = await bcrypt.hash(input.newPassword, 12);
    const verificationUrl = await createVerification(user.id, EmailVerificationPurpose.PASSWORD_CHANGE, pendingPasswordHash);
    await deliverVerification(user.email, verificationUrl, EmailVerificationPurpose.PASSWORD_CHANGE);

    res.json({ ok: true, message: "Check your email to confirm this password change.", ...(env.NODE_ENV === "production" ? {} : { verificationUrl }) });
  })
);

// Request a reset link for a forgotten password (used while signed out).
const forgotPasswordSchema = z.object({
  email: emailSchema
});

authRouter.post(
  "/forgot-password",
  asyncHandler(async (req, res) => {
    const input = forgotPasswordSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: input.email } });

    // Base response is the same whether or not the account exists, to avoid
    // leaking which emails are registered.
    const response: { ok: true; resetUrl?: string } = { ok: true };

    if (user) {
      // Invalidate any outstanding tokens for this user, then mint a fresh one.
      await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

      const rawToken = randomBytes(32).toString("hex");
      const resetRecord = await prisma.passwordResetToken.create({
        data: {
          tokenHash: hashResetToken(rawToken),
          userId: user.id,
          expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS)
        }
      });

      const resetUrl = `${env.APP_URL}/reset-password?token=${rawToken}`;
      try {
        await deliverPasswordReset(user.email, resetUrl);
      } catch (error) {
        await prisma.passwordResetToken.deleteMany({ where: { id: resetRecord.id } });
        console.error("Password-reset email delivery failed", error instanceof Error ? error.message : "Unknown email error");
      }
      if (env.NODE_ENV !== "production") {
        response.resetUrl = resetUrl;
      }
    }

    res.json(response);
  })
);

// Complete a reset using the token from the link.
const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema
});

authRouter.post(
  "/reset-password",
  asyncHandler(async (req, res) => {
    const input = resetPasswordSchema.parse(req.body);
    const tokenHash = hashResetToken(input.token);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true }
    });

    if (!record) {
      throw new HttpError(400, "This reset link is invalid or has expired");
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    await prisma.$transaction(async (tx) => {
      const consumed = await tx.passwordResetToken.updateMany({
        where: { id: record.id, tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() }
      });
      if (consumed.count !== 1) {
        throw new HttpError(400, "This reset link is invalid or has expired");
      }
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash, authVersion: { increment: 1 } } });
      await tx.passwordResetToken.deleteMany({ where: { userId: record.userId, id: { not: record.id } } });
    });

    res.json({ ok: true });
  })
);

const verifyEmailSchema = z.object({ token: z.string().min(1) });

authRouter.post(
  "/verify-email",
  asyncHandler(async (req, res) => {
    const { token } = verifyEmailSchema.parse(req.body);
    const record = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash: hashResetToken(token) }
    });

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new HttpError(400, "This verification link is invalid or has expired");
    }

    await prisma.$transaction(async (tx) => {
      const consumed = await tx.emailVerificationToken.updateMany({
        where: { id: record.id, tokenHash: hashResetToken(token), usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() }
      });
      if (consumed.count !== 1) {
        throw new HttpError(400, "This verification link is invalid or has expired");
      }
      await tx.user.update({
        where: { id: record.userId },
        data: {
          ...(record.purpose === EmailVerificationPurpose.REGISTRATION ? { emailVerifiedAt: new Date() } : {}),
          ...(record.purpose === EmailVerificationPurpose.PASSWORD_CHANGE && record.pendingPasswordHash
            ? { passwordHash: record.pendingPasswordHash, authVersion: { increment: 1 } }
            : {})
        }
      });
    });

    res.json({ ok: true, purpose: record.purpose });
  })
);
