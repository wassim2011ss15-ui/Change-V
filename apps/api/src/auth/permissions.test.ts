import { describe, expect, it } from "vitest";
import { UserRole } from "@prisma/client";
import { hasRequiredRole } from "./permissions.js";

describe("role authorization", () => {
  it("allows users to access user-level routes only", () => {
    expect(hasRequiredRole(UserRole.USER, [UserRole.USER])).toBe(true);
    expect(hasRequiredRole(UserRole.USER, [UserRole.MODERATOR])).toBe(false);
    expect(hasRequiredRole(UserRole.USER, [UserRole.ADMIN])).toBe(false);
  });

  it("allows moderators to access moderation routes but not admin-only routes", () => {
    expect(hasRequiredRole(UserRole.MODERATOR, [UserRole.MODERATOR])).toBe(true);
    expect(hasRequiredRole(UserRole.MODERATOR, [UserRole.USER])).toBe(true);
    expect(hasRequiredRole(UserRole.MODERATOR, [UserRole.ADMIN])).toBe(false);
  });

  it("allows admins to access all lower privilege route groups", () => {
    expect(hasRequiredRole(UserRole.ADMIN, [UserRole.ADMIN])).toBe(true);
    expect(hasRequiredRole(UserRole.ADMIN, [UserRole.MODERATOR])).toBe(true);
    expect(hasRequiredRole(UserRole.ADMIN, [UserRole.USER])).toBe(true);
  });

  it("denies access when no role is explicitly allowed", () => {
    expect(hasRequiredRole(UserRole.ADMIN, [])).toBe(false);
  });
});
