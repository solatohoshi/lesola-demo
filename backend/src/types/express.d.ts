import type { Role } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        emailVerifiedAt?: Date | null;
        displayName: string;
        bio?: string | null;
        avatarUrl?: string | null;
        profileBackgroundUrl?: string | null;
        interests?: string[];
        isProfilePrivate: boolean;
        showActivity: boolean;
        role: Role;
      };
    }
  }
}

export {};
