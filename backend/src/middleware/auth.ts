import type { Role } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { type Capability, roleHasCapability } from "../auth/capabilities.js";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http.js";
import { verifyAccessToken } from "../utils/auth.js";

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.header("Authorization");
    const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;

    if (!token) {
      throw new HttpError(401, "Authentication required");
    }

    const payload = verifyAccessToken(token);
    // Load the profile interests used by the current session response.
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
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
        role: true,
        authVersion: true
      }
    });

    if (!user) {
      throw new HttpError(401, "Invalid authentication token");
    }

    if (payload.authVersion !== user.authVersion) {
      throw new HttpError(401, "This session has expired. Sign in again.");
    }

    if (!user.emailVerifiedAt) {
      throw new HttpError(403, "Verify your email address before using this account");
    }

    req.user = {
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
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new HttpError(401, "Authentication required"));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new HttpError(403, "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}

export function requireCapability(capability: Capability) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new HttpError(401, "Authentication required"));
      return;
    }

    if (!roleHasCapability(req.user.role, capability)) {
      next(new HttpError(403, "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}

export async function optionalViewerUserId(req: Request) {
  const header = req.header("Authorization");
  const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
  if (!token) return null;

  try {
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, authVersion: true, emailVerifiedAt: true }
    });
    if (!user?.emailVerifiedAt || user.authVersion !== payload.authVersion) return null;
    return user.id;
  } catch {
    return null;
  }
}
