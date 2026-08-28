import { Role } from "@prisma/client";

export const capabilities = [
  "catalog:manage",
  "content:manage",
  "community:manage",
  "people:manage",
  "users:manage",
  "reports:moderate",
  "audit:read"
] as const;

export type Capability = (typeof capabilities)[number];

export const roleCapabilities: Record<Role, ReadonlySet<Capability>> = {
  USER: new Set(),
  MODERATOR: new Set(["people:manage", "reports:moderate"]),
  ADMIN: new Set(capabilities)
};

export function roleHasCapability(role: Role, capability: Capability) {
  return roleCapabilities[role].has(capability);
}
