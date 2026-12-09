import { afterEach, describe, expect, it, vi } from "vitest";
import { UserRole, UserStatus, type PrismaClient } from "@prisma/client";
import { buildApp } from "../app.js";

const originalSecret = process.env.JWT_ACCESS_SECRET;
const userId = "11111111-1111-4111-8111-111111111111";
const otherUserId = "22222222-2222-4222-8222-222222222222";

function fakeDatabase() {
  const db = {
    user: {
      findUnique: vi.fn().mockResolvedValue({
        id: userId,
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      }),
      findFirst: vi.fn(),
    },
    session: {
      findUnique: vi.fn().mockResolvedValue({
        userId,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      }),
    },
    friendship: {
      findUnique: vi.fn().mockResolvedValue(null),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    block: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      upsert: vi.fn().mockResolvedValue({ id: "block-id" }),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    friendRequest: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      updateMany: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
    },
    exchangeProposal: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    offer: {
      findFirst: vi.fn(),
    },
    notification: {
      create: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
    },
    report: { create: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
    message: { findUnique: vi.fn() },
    conversation: { create: vi.fn(), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    $transaction: vi.fn(),
    $queryRaw: vi.fn().mockResolvedValue([{ "?column?": 1 }]),
  };
  db.$transaction.mockImplementation(async (callback) => callback(db));
  return db;
}

async function authenticatedApp(db: ReturnType<typeof fakeDatabase>) {
  process.env.JWT_ACCESS_SECRET = "test-secret-long-enough-for-ci-1234567890";
  const app = await buildApp({ prismaClient: db as unknown as PrismaClient, logger: false });
  await app.ready();
  const token = app.jwt.sign({ sub: userId, sid: "test-session" });
  return { app, headers: { cookie: `cv_access=${token}` } };
}

afterEach(() => {
  if (originalSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
  else process.env.JWT_ACCESS_SECRET = originalSecret;
});

describe("social API authorization and validation", () => {
  it("denies social endpoints without an authenticated session", async () => {
    process.env.JWT_ACCESS_SECRET = "test-secret-long-enough-for-ci-1234567890";
    const db = fakeDatabase();
    const app = await buildApp({ prismaClient: db as unknown as PrismaClient, logger: false });
    const response = await app.inject({ method: "GET", url: "/friends" });
    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it("rejects a friend request addressed to the authenticated user", async () => {
    const db = fakeDatabase();
    const { app, headers } = await authenticatedApp(db);
    const response = await app.inject({
      method: "POST",
      url: "/friend-requests",
      headers,
      payload: { recipientId: userId },
    });
    expect(response.statusCode).toBe(400);
    expect(db.friendRequest.create).not.toHaveBeenCalled();
    await app.close();
  });

  it("does not allow private proposals to users who are not accepted friends", async () => {
    const db = fakeDatabase();
    const { app, headers } = await authenticatedApp(db);
    const response = await app.inject({
      method: "POST",
      url: "/exchange-proposals",
      headers,
      payload: {
        recipientId: otherUserId,
        senderOfferId: "33333333-3333-4333-8333-333333333333",
      },
    });
    expect(response.statusCode).toBe(403);
    expect(db.offer.findFirst).not.toHaveBeenCalled();
    expect(db.exchangeProposal.create).not.toHaveBeenCalled();
    await app.close();
  });

  it("does not expose or accept a friend request addressed to another user", async () => {
    const db = fakeDatabase();
    const { app, headers } = await authenticatedApp(db);
    const response = await app.inject({
      method: "POST",
      url: "/friend-requests/44444444-4444-4444-8444-444444444444/accept",
      headers,
    });
    expect(response.statusCode).toBe(404);
    expect(db.friendRequest.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "44444444-4444-4444-8444-444444444444",
          recipientId: userId,
        },
      }),
    );
    await app.close();
  });

  it("does not allow a non-recipient to accept a private proposal", async () => {
    const db = fakeDatabase();
    const { app, headers } = await authenticatedApp(db);
    const response = await app.inject({
      method: "POST",
      url: "/exchange-proposals/55555555-5555-4555-8555-555555555555/accept",
      headers,
    });
    expect(response.statusCode).toBe(404);
    expect(db.exchangeProposal.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "55555555-5555-4555-8555-555555555555",
          recipientId: userId,
          status: "PENDING",
        },
      }),
    );
    expect(db.conversation.create).not.toHaveBeenCalled();
    await app.close();
  });
  it("rejects attempts to block the authenticated user", async () => {
    const db = fakeDatabase();
    const { app, headers } = await authenticatedApp(db);
    const response = await app.inject({
      method: "POST",
      url: "/blocks",
      headers,
      payload: { userId },
    });
    expect(response.statusCode).toBe(400);
    expect(db.block.upsert).not.toHaveBeenCalled();
    await app.close();
  });

  it("blocks a user and closes the friendship, pending requests, proposals, and conversations", async () => {
    const db = fakeDatabase();
    db.user.findFirst.mockResolvedValue({ id: otherUserId });
    const { app, headers } = await authenticatedApp(db);
    const response = await app.inject({
      method: "POST",
      url: "/blocks",
      headers,
      payload: { userId: otherUserId },
    });
    expect(response.statusCode).toBe(201);
    expect(db.block.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { blockerId_blockedId: { blockerId: userId, blockedId: otherUserId } },
      }),
    );
    expect(db.friendship.deleteMany).toHaveBeenCalled();
    expect(db.friendRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "DECLINED" } }),
    );
    expect(db.exchangeProposal.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "DECLINED" } }),
    );
    expect(db.conversation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "CLOSED" } }),
    );
    await app.close();
  });

  it("prevents sending friend requests when either user has blocked the other", async () => {
    const db = fakeDatabase();
    db.block.findFirst.mockResolvedValue({ id: "existing-block" });
    const { app, headers } = await authenticatedApp(db);
    const response = await app.inject({
      method: "POST",
      url: "/friend-requests",
      headers,
      payload: { recipientId: otherUserId },
    });
    expect(response.statusCode).toBe(403);
    expect(db.friendRequest.create).not.toHaveBeenCalled();
    await app.close();
  });
});
