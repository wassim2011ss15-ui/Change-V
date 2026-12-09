import type { UserRole } from "@prisma/client";

const ROLE_LEVEL: Record<UserRole, number> = {
  USER: 0,
  MODERATOR: 1,
  ADMIN: 2,
};

export function hasRequiredRole(userRole: UserRole, allowedRoles: readonly UserRole[]): boolean {
  return allowedRoles.some((allowedRole) => ROLE_LEVEL[userRole] >= ROLE_LEVEL[allowedRole]);
}
