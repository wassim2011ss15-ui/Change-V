import { afterEach, describe, expect, it, vi } from "vitest";
import { UserRole, UserStatus, type PrismaClient } from "@prisma/client";
import { buildApp } from "../app.js";

const originalSecret = process.env.JWT_ACCESS_SECRET;

function fakeDatabase(role: UserRole) {
  return {
    user: {
      findUnique: vi.fn().mockResolvedValue({ id: "test-user", role, status: UserStatus.ACTIVE }),
      findMany: vi.fn().mockResolvedValue([]),
    },
    report: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
    },
    session: {
      findUnique: vi.fn().mockResolvedValue({
        userId: "test-user",
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      }),
    },
    $queryRaw: vi.fn().mockResolvedValue([{ "?column?": 1 }]),
  } as unknown as PrismaClient;
}

afterEach(() => {
  if (originalSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
  else process.env.JWT_ACCESS_SECRET = originalSecret;
});

describe("API route authorization", () => {
  it("denies protected routes when no access cookie is supplied", async () => {
    process.env.JWT_ACCESS_SECRET = "test-secret-long-enough-for-ci-1234567890";
    const app = await buildApp({ prismaClient: fakeDatabase(UserRole.ADMIN), logger: false });
    await app.ready();
    const response = await app.inject({ method: "GET", url: "/admin/users" });
    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it("allows moderators into moderation routes but denies admin-only routes", async () => {
    process.env.JWT_ACCESS_SECRET = "test-secret-long-enough-for-ci-1234567890";
    const app = await buildApp({ prismaClient: fakeDatabase(UserRole.MODERATOR), logger: false });
    await app.ready();
    const accessToken = app.jwt.sign({ sub: "test-user", sid: "test-session" });

    const moderationResponse = await app.inject({
      method: "GET",
      url: "/moderation/reports",
      headers: { cookie: `cv_access=${accessToken}` },
    });
    const adminResponse = await app.inject({
      method: "GET",
      url: "/admin/users",
      headers: { cookie: `cv_access=${accessToken}` },
    });

    expect(moderationResponse.statusCode).toBe(200);
    expect(adminResponse.statusCode).toBe(403);
    await app.close();
  });

  it("allows administrators into admin-only routes", async () => {
    process.env.JWT_ACCESS_SECRET = "test-secret-long-enough-for-ci-1234567890";
    const app = await buildApp({ prismaClient: fakeDatabase(UserRole.ADMIN), logger: false });
    await app.ready();
    const accessToken = app.jwt.sign({ sub: "test-user" });
    const response = await app.inject({
      method: "GET",
      url: "/admin/users",
      headers: { cookie: `cv_access=${accessToken}` },
    });
    expect(response.statusCode).toBe(200);
    await app.close();
  });

  it("adds secure response headers to API responses", async () => {
    process.env.JWT_ACCESS_SECRET = "test-secret-long-enough-for-ci-1234567890";
    const app = await buildApp({ prismaClient: fakeDatabase(UserRole.ADMIN), logger: false });
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBeDefined();
    await app.close();
  });
});
