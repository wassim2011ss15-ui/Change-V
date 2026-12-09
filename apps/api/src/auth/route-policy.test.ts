import { describe, expect, it } from "vitest";
import { UserRole } from "@prisma/client";
import { hasRequiredRole } from "./permissions.js";

describe("default-deny route policy", () => {
  it("does not grant moderator access to admin-only operations", () => {
    const adminOnly = [UserRole.ADMIN] as const;
    expect(hasRequiredRole(UserRole.MODERATOR, adminOnly)).toBe(false);
  });

  it("requires a moderator or administrator for moderation operations", () => {
    const moderationRoles = [UserRole.MODERATOR, UserRole.ADMIN] as const;
    expect(hasRequiredRole(UserRole.USER, moderationRoles)).toBe(false);
    expect(hasRequiredRole(UserRole.MODERATOR, moderationRoles)).toBe(true);
    expect(hasRequiredRole(UserRole.ADMIN, moderationRoles)).toBe(true);
  });
});
