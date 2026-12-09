import type { UserRole } from "@prisma/client";
import type { AuthenticatedUser } from "./types.js";

declare module "fastify" {
  interface FastifyContextConfig {
    public?: boolean;
    roles?: UserRole[];
  }

  interface FastifyRequest {
    authUser: AuthenticatedUser | null;
  }
}
