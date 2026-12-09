import { Prisma, type PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { canAccessConversation } from "../messaging/policy.js";
import {
  canDecidePendingRequest,
  canSendFriendRequest,
  canSendPrivateProposal,
  orderedUserPair,
} from "./policy.js";

const uuid = z.string().uuid();
const paging = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
const requestBody = z.object({ recipientId: uuid });
const proposalBody = z.object({
  recipientId: uuid,
  senderOfferId: uuid,
  recipientOfferId: uuid.optional(),
});

async function areFriends(db: PrismaClient, first: string, second: string): Promise<boolean> {
  const [userAId, userBId] = orderedUserPair(first, second);
  return Boolean(
    await db.friendship.findUnique({ where: { userAId_userBId: { userAId, userBId } } }),
  );
}

export async function registerSocialRoutes(app: FastifyInstance, db: PrismaClient): Promise<void> {
  app.get<{ Querystring: unknown }>("/users", async (request, reply) => {
    const query = z
      .object({
        q: z.string().trim().min(2).max(60),
        ...paging.shape,
      })
      .safeParse(request.query);
    if (!query.success) return reply.code(400).send({ error: "Invalid search." });
    const { q, page, pageSize } = query.data;
    const currentUserId = request.authUser!.id;
    const where: Prisma.UserWhereInput = {
      id: { not: currentUserId },
      status: "ACTIVE",
      profile: { is: { displayName: { contains: q, mode: "insensitive" } } },
      NOT: [
        { blocksReceived: { some: { blockerId: currentUserId } } },
        { blocksInitiated: { some: { blockedId: currentUserId } } },
      ],
    };
    const [users, total] = await Promise.all([
      db.user.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { profile: { displayName: "asc" } },
        select: { id: true, profile: { select: { displayName: true, avatarUrl: true } } },
      }),
      db.user.count({ where }),
    ]);
    return {
      users,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    };
  });

  app.get("/blocks", async (request) => {
    const blocks = await db.block.findMany({
      where: { blockerId: request.authUser!.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        blocked: {
          select: { id: true, profile: { select: { displayName: true, avatarUrl: true } } },
        },
      },
    });
    return { blocks: blocks.map((entry) => entry.blocked) };
  });

  app.post<{ Body: unknown }>(
    "/blocks",
    { config: { rateLimit: { max: 20, timeWindow: "1 hour" } } },
    async (request, reply) => {
      const parsed = z.object({ userId: uuid }).safeParse(request.body);
      if (!parsed.success || parsed.data.userId === request.authUser!.id) {
        return reply.code(400).send({ error: "Invalid user to block." });
      }
      const blockerId = request.authUser!.id;
      const blockedId = parsed.data.userId;
      const target = await db.user.findFirst({
        where: { id: blockedId, status: "ACTIVE" },
        select: { id: true },
      });
      if (!target) return reply.code(404).send({ error: "User not found." });
      await db.$transaction(async (tx) => {
        await tx.block.upsert({
          where: { blockerId_blockedId: { blockerId, blockedId } },
          create: { blockerId, blockedId },
          update: {},
        });
        const [userAId, userBId] = orderedUserPair(blockerId, blockedId);
        await tx.friendship.deleteMany({ where: { userAId, userBId } });
        await tx.friendRequest.updateMany({
          where: {
            status: "PENDING",
            OR: [
              { senderId: blockerId, recipientId: blockedId },
              { senderId: blockedId, recipientId: blockerId },
            ],
          },
          data: { status: "DECLINED" },
        });
        await tx.exchangeProposal.updateMany({
          where: {
            status: "PENDING",
            OR: [
              { senderId: blockerId, recipientId: blockedId },
              { senderId: blockedId, recipientId: blockerId },
            ],
          },
          data: { status: "DECLINED" },
        });
        await tx.conversation.updateMany({
          where: {
            status: "OPEN",
            OR: [
              { participantAId: blockerId, participantBId: blockedId },
              { participantAId: blockedId, participantBId: blockerId },
            ],
          },
          data: { status: "CLOSED" },
        });
      });
      return reply.code(201).send({ blocked: true });
    },
  );

  app.delete<{ Params: { userId: string } }>("/blocks/:userId", async (request, reply) => {
    const blockedId = uuid.safeParse(request.params.userId);
    if (!blockedId.success || blockedId.data === request.authUser!.id) {
      return reply.code(400).send({ error: "Invalid user to unblock." });
    }
    const result = await db.block.deleteMany({
      where: { blockerId: request.authUser!.id, blockedId: blockedId.data },
    });
    if (result.count !== 1) return reply.code(404).send({ error: "Block not found." });
    return { unblocked: true };
  });

  app.get("/notifications", async (request) => {
    const userId = request.authUser!.id;
    const [notifications, unreadCount] = await Promise.all([
      db.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          type: true,
          title: true,
          body: true,
          targetType: true,
          targetId: true,
          readAt: true,
          createdAt: true,
        },
      }),
      db.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { notifications, unreadCount };
  });

  app.patch<{ Params: { id: string } }>("/notifications/:id/read", async (request, reply) => {
    const id = uuid.safeParse(request.params.id);
    if (!id.success) return reply.code(400).send({ error: "Invalid notification id." });
    const userId = request.authUser!.id;
    const notification = await db.notification.findFirst({
      where: { id: id.data, userId },
      select: { id: true },
    });
    if (!notification) return reply.code(404).send({ error: "Notification not found." });
    await db.notification.updateMany({
      where: { id: notification.id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { read: true };
  });

  app.get("/friends", async (request) => {
    const id = request.authUser!.id;
    const rows = await db.friendship.findMany({
      where: { OR: [{ userAId: id }, { userBId: id }] },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        userAId: true,
        userBId: true,
        userA: {
          select: { id: true, profile: { select: { displayName: true, avatarUrl: true } } },
        },
        userB: {
          select: { id: true, profile: { select: { displayName: true, avatarUrl: true } } },
        },
      },
    });
    return { friends: rows.map((row) => (row.userAId === id ? row.userB : row.userA)) };
  });

  app.delete<{ Params: { friendId: string } }>("/friends/:friendId", async (request, reply) => {
    const friendId = uuid.safeParse(request.params.friendId);
    if (!friendId.success || friendId.data === request.authUser!.id) {
      return reply.code(400).send({ error: "Invalid friend." });
    }
    const [userAId, userBId] = orderedUserPair(request.authUser!.id, friendId.data);
    const removed = await db.friendship.deleteMany({ where: { userAId, userBId } });
    if (removed.count !== 1) return reply.code(404).send({ error: "Friendship not found." });
    return { removed: true };
  });

  app.post<{ Body: unknown }>(
    "/reports",
    { config: { rateLimit: { max: 5, timeWindow: "1 hour" } } },
    async (request, reply) => {
      const parsed = z
        .object({
          targetType: z.enum(["USER", "OFFER", "MESSAGE"]),
          targetId: uuid,
          reason: z.string().trim().min(3).max(120),
          details: z.string().trim().max(2000).optional(),
        })
        .safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: "Invalid report." });

      const reporterId = request.authUser!.id;
      const { targetType, targetId, reason, details } = parsed.data;
      if (targetType === "USER") {
        if (targetId === reporterId)
          return reply.code(400).send({ error: "You cannot report yourself." });
        const target = await db.user.findFirst({
          where: { id: targetId, status: "ACTIVE" },
          select: { id: true },
        });
        if (!target) return reply.code(404).send({ error: "Reported user not found." });
      } else if (targetType === "OFFER") {
        const target = await db.offer.findFirst({
          where: { id: targetId, status: "PUBLISHED" },
          select: { id: true },
        });
        if (!target) return reply.code(404).send({ error: "Reported offer not found." });
      } else {
        const target = await db.message.findUnique({
          where: { id: targetId },
          select: {
            id: true,
            conversation: { select: { participantAId: true, participantBId: true } },
          },
        });
        if (!target) return reply.code(404).send({ error: "Reported message not found." });
        if (
          !canAccessConversation(
            reporterId,
            target.conversation.participantAId,
            target.conversation.participantBId,
          )
        ) {
          return reply.code(403).send({ error: "You cannot report a message you cannot access." });
        }
      }

      const report = await db.report.create({
        data: { reporterId, targetType, targetId, reason, details: details || null },
        select: { id: true, targetType: true, targetId: true, status: true, createdAt: true },
      });
      return reply.code(201).send({ report });
    },
  );

  app.get("/friend-requests", async (request) => {
    const id = request.authUser!.id;
    const [incoming, outgoing] = await Promise.all([
      db.friendRequest.findMany({
        where: { recipientId: id, status: "PENDING" },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          createdAt: true,
          sender: {
            select: { id: true, profile: { select: { displayName: true, avatarUrl: true } } },
          },
        },
      }),
      db.friendRequest.findMany({
        where: { senderId: id, status: "PENDING" },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          createdAt: true,
          recipient: {
            select: { id: true, profile: { select: { displayName: true, avatarUrl: true } } },
          },
        },
      }),
    ]);
    return { incoming, outgoing };
  });

  app.post<{ Body: unknown }>(
    "/friend-requests",
    { config: { rateLimit: { max: 20, timeWindow: "1 hour" } } },
    async (request, reply) => {
      const parsed = requestBody.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: "Invalid recipient." });
      const senderId = request.authUser!.id;
      const recipientId = parsed.data.recipientId;
      if (!canSendFriendRequest(senderId, recipientId))
        return reply.code(400).send({ error: "You cannot add yourself." });
      const activeBlock = await db.block.findFirst({
        where: {
          OR: [
            { blockerId: senderId, blockedId: recipientId },
            { blockerId: recipientId, blockedId: senderId },
          ],
        },
        select: { id: true },
      });
      if (activeBlock) return reply.code(403).send({ error: "This action is unavailable." });
      const recipient = await db.user.findFirst({
        where: { id: recipientId, status: "ACTIVE" },
        select: { id: true },
      });
      if (!recipient) return reply.code(404).send({ error: "User not found." });
      if (await areFriends(db, senderId, recipientId))
        return reply.code(409).send({ error: "Already friends." });
      const reverse = await db.friendRequest.findFirst({
        where: { senderId: recipientId, recipientId: senderId, status: "PENDING" },
      });
      if (reverse)
        return reply
          .code(409)
          .send({ error: "This user has already requested to be your friend." });
      try {
        const friendRequest = await db.$transaction(async (tx) => {
          const created = await tx.friendRequest.create({ data: { senderId, recipientId } });
          await tx.notification.create({
            data: {
              userId: recipientId,
              type: "FRIEND_REQUEST",
              title: "Friend request",
              body: "You received a friend request.",
              targetType: "friend-request",
              targetId: created.id,
            },
          });
          return created;
        });
        return reply.code(201).send({ friendRequest });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          return reply.code(409).send({ error: "A request already exists." });
        }
        throw error;
      }
    },
  );

  app.post<{ Params: { id: string } }>("/friend-requests/:id/accept", async (request, reply) => {
    const id = uuid.safeParse(request.params.id);
    if (!id.success) return reply.code(400).send({ error: "Invalid request id." });
    const recipientId = request.authUser!.id;
    const result = await db.$transaction(async (tx) => {
      const pending = await tx.friendRequest.findFirst({
        where: { id: id.data, recipientId },
        select: { id: true, senderId: true, status: true },
      });
      if (!pending || !canDecidePendingRequest(request.authUser!.id, recipientId, pending.status))
        return null;
      const sender = await tx.user.findFirst({
        where: { id: pending.senderId, status: "ACTIVE" },
        select: { id: true },
      });
      if (!sender) return null;
      const changed = await tx.friendRequest.updateMany({
        where: { id: pending.id, recipientId, status: "PENDING" },
        data: { status: "ACCEPTED" },
      });
      if (changed.count !== 1) return null;
      const [userAId, userBId] = orderedUserPair(recipientId, pending.senderId);
      const friendship = await tx.friendship.upsert({
        where: { userAId_userBId: { userAId, userBId } },
        create: { userAId, userBId },
        update: {},
      });
      await tx.notification.create({
        data: {
          userId: pending.senderId,
          type: "FRIEND_REQUEST_ACCEPTED",
          title: "Friend request accepted",
          body: "Your friend request was accepted.",
          targetType: "friendship",
          targetId: friendship.id,
        },
      });
      return friendship;
    });
    if (!result) return reply.code(404).send({ error: "Pending request not found." });
    return { friendship: result };
  });

  app.post<{ Params: { id: string } }>("/friend-requests/:id/decline", async (request, reply) => {
    const id = uuid.safeParse(request.params.id);
    if (!id.success) return reply.code(400).send({ error: "Invalid request id." });
    const changed = await db.friendRequest.updateMany({
      where: { id: id.data, recipientId: request.authUser!.id, status: "PENDING" },
      data: { status: "DECLINED" },
    });
    if (changed.count !== 1) return reply.code(404).send({ error: "Pending request not found." });
    return { declined: true };
  });

  app.get("/exchange-proposals", async (request) => {
    const id = request.authUser!.id;
    const [incoming, outgoing] = await Promise.all([
      db.exchangeProposal.findMany({
        where: { recipientId: id },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          status: true,
          conversationId: true,
          createdAt: true,
          sender: { select: { id: true, profile: { select: { displayName: true } } } },
          senderOffer: { select: { id: true, title: true, platform: true } },
          recipientOffer: { select: { id: true, title: true, platform: true } },
        },
      }),
      db.exchangeProposal.findMany({
        where: { senderId: id },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          status: true,
          conversationId: true,
          createdAt: true,
          recipient: { select: { id: true, profile: { select: { displayName: true } } } },
          senderOffer: { select: { id: true, title: true, platform: true } },
          recipientOffer: { select: { id: true, title: true, platform: true } },
        },
      }),
    ]);
    return { incoming, outgoing };
  });

  app.post<{ Body: unknown }>(
    "/exchange-proposals",
    { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
    async (request, reply) => {
      const parsed = proposalBody.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: "Invalid proposal." });
      const senderId = request.authUser!.id;
      const { recipientId, senderOfferId, recipientOfferId } = parsed.data;
      const activeBlock = await db.block.findFirst({
        where: {
          OR: [
            { blockerId: senderId, blockedId: recipientId },
            { blockerId: recipientId, blockedId: senderId },
          ],
        },
        select: { id: true },
      });
      if (activeBlock) return reply.code(403).send({ error: "This action is unavailable." });
      if (
        !canSendPrivateProposal(senderId, recipientId, await areFriends(db, senderId, recipientId))
      ) {
        return reply
          .code(403)
          .send({ error: "Private proposals are only available between friends." });
      }
      const [senderOffer, recipient] = await Promise.all([
        db.offer.findFirst({
          where: { id: senderOfferId, ownerId: senderId, status: "PUBLISHED" },
          select: { id: true },
        }),
        db.user.findFirst({ where: { id: recipientId, status: "ACTIVE" }, select: { id: true } }),
      ]);
      if (!senderOffer || !recipient)
        return reply.code(404).send({ error: "Offer or recipient not found." });
      if (recipientOfferId) {
        const theirOffer = await db.offer.findFirst({
          where: { id: recipientOfferId, ownerId: recipientId, status: "PUBLISHED" },
          select: { id: true },
        });
        if (!theirOffer)
          return reply
            .code(400)
            .send({ error: "Recipient offer must be a published offer owned by that friend." });
      }
      const proposal = await db.$transaction(async (tx) => {
        const [userAId, userBId] = orderedUserPair(senderId, recipientId);
        const friendship = await tx.friendship.findUnique({
          where: { userAId_userBId: { userAId, userBId } },
          select: { id: true },
        });
        if (!friendship) return null;
        const created = await tx.exchangeProposal.create({
          data: {
            senderId,
            recipientId,
            senderOfferId,
            recipientOfferId: recipientOfferId ?? null,
          },
        });
        await tx.notification.create({
          data: {
            userId: recipientId,
            type: "EXCHANGE_PROPOSAL",
            title: "Private exchange proposal",
            body: "A friend sent you a private exchange proposal.",
            targetType: "exchange-proposal",
            targetId: created.id,
          },
        });
        return created;
      });
      if (!proposal) {
        return reply
          .code(403)
          .send({ error: "Private proposals are only available between friends." });
      }
      return reply.code(201).send({ proposal });
    },
  );

  app.post<{ Params: { id: string } }>("/exchange-proposals/:id/accept", async (request, reply) => {
    const id = uuid.safeParse(request.params.id);
    if (!id.success) return reply.code(400).send({ error: "Invalid proposal id." });
    const recipientId = request.authUser!.id;
    const result = await db.$transaction(async (tx) => {
      const proposal = await tx.exchangeProposal.findFirst({
        where: { id: id.data, recipientId, status: "PENDING" },
        select: { id: true, senderId: true },
      });
      if (!proposal) return null;
      const [userAId, userBId] = orderedUserPair(proposal.senderId, recipientId);
      const friendship = await tx.friendship.findUnique({
        where: { userAId_userBId: { userAId, userBId } },
        select: { id: true },
      });
      if (!friendship) return null;
      const changed = await tx.exchangeProposal.updateMany({
        where: { id: proposal.id, recipientId, status: "PENDING" },
        data: { status: "ACCEPTED" },
      });
      if (changed.count !== 1) return null;
      const [participantAId, participantBId] = orderedUserPair(proposal.senderId, recipientId);
      const conversation = await tx.conversation.create({
        data: { participantAId, participantBId },
        select: { id: true, participantAId: true, participantBId: true, status: true },
      });
      await tx.exchangeProposal.update({
        where: { id: proposal.id },
        data: { conversationId: conversation.id },
      });
      await tx.notification.create({
        data: {
          userId: proposal.senderId,
          type: "EXCHANGE_PROPOSAL_DECIDED",
          title: "Proposal accepted",
          body: "Your private exchange proposal was accepted.",
          targetType: "conversation",
          targetId: conversation.id,
        },
      });
      return conversation;
    });
    if (!result) return reply.code(404).send({ error: "Pending proposal not found." });
    return { conversation: result };
  });

  app.post<{ Params: { id: string } }>(
    "/exchange-proposals/:id/decline",
    async (request, reply) => {
      const id = uuid.safeParse(request.params.id);
      if (!id.success) return reply.code(400).send({ error: "Invalid proposal id." });
      const recipientId = request.authUser!.id;
      const proposal = await db.exchangeProposal.findFirst({
        where: { id: id.data, recipientId, status: "PENDING" },
        select: { id: true, senderId: true },
      });
      if (!proposal) return reply.code(404).send({ error: "Pending proposal not found." });
      const changed = await db.exchangeProposal.updateMany({
        where: { id: proposal.id, recipientId, status: "PENDING" },
        data: { status: "DECLINED" },
      });
      if (changed.count !== 1)
        return reply.code(404).send({ error: "Pending proposal not found." });
      await db.notification.create({
        data: {
          userId: proposal.senderId,
          type: "EXCHANGE_PROPOSAL_DECIDED",
          title: "Proposal declined",
          body: "Your private exchange proposal was declined.",
          targetType: "exchange-proposal",
          targetId: proposal.id,
        },
      });
      return { declined: true };
    },
  );
}
