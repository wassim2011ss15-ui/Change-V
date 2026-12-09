import { Prisma, type PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { canAccessConversation, canSendMessage } from "./policy.js";
import { isBlockedBetween } from "../social/block-policy.js";

const uuidSchema = z.string().uuid();
const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
const sendMessageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

export async function registerMessagingRoutes(
  app: FastifyInstance,
  db: PrismaClient,
): Promise<void> {
  app.get<{ Querystring: unknown }>("/conversations", async (request, reply) => {
    const parsed = paginationSchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid pagination." });
    }
    const { page, pageSize } = parsed.data;
    const userId = request.authUser!.id;
    const blockRows = await db.block.findMany({
      where: { OR: [{ blockerId: userId }, { blockedUserId: userId }] },
      select: { blockerId: true, blockedUserId: true },
    });
    const blockedIds = blockRows.map((row) =>
      row.blockerId === userId ? row.blockedUserId : row.blockerId,
    );
    const where: Prisma.ConversationWhereInput = {
      OR: [
        { participantAId: userId, participantBId: { notIn: blockedIds } },
        { participantBId: userId, participantAId: { notIn: blockedIds } },
      ],
    };
    const [conversations, total] = await Promise.all([
      db.conversation.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          status: true,
          updatedAt: true,
          participantA: {
            select: { id: true, profile: { select: { displayName: true } } },
          },
          participantB: {
            select: { id: true, profile: { select: { displayName: true } } },
          },
          messages: {
            take: 1,
            orderBy: { createdAt: "desc" },
            select: { body: true, createdAt: true },
          },
        },
      }),
      db.conversation.count({ where }),
    ]);
    return {
      conversations,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  });

  app.post<{ Body: unknown }>("/conversations", async (request, reply) => {
    const parsed = z.object({ matchId: uuidSchema }).safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid match." });
    }
    const match = await db.match.findUnique({
      where: { id: parsed.data.matchId },
      include: {
        offerA: { select: { ownerId: true } },
        offerB: { select: { ownerId: true } },
      },
    });
    if (!match) {
      return reply.code(404).send({ error: "Match not found." });
    }
    const userId = request.authUser!.id;
    if (match.offerA.ownerId !== userId && match.offerB.ownerId !== userId) {
      return reply.code(403).send({
        error: "Only a match participant can open its conversation.",
      });
    }
    if (match.status !== "SUGGESTED" && match.status !== "ACCEPTED") {
      return reply.code(409).send({
        error: "This match is no longer available.",
      });
    }
    const participantAId = match.offerA.ownerId;
    const participantBId = match.offerB.ownerId;
    if (await isBlockedBetween(db, participantAId, participantBId)) {
      return reply.code(403).send({ error: "This conversation is unavailable." });
    }
    const conversation = await db.$transaction(async (tx) => {
      await tx.match.update({
        where: { id: match.id },
        data: { status: "ACCEPTED" },
      });
      return tx.conversation.upsert({
        where: { matchId: match.id },
        create: { matchId: match.id, participantAId, participantBId },
        update: {},
        select: {
          id: true,
          status: true,
          participantAId: true,
          participantBId: true,
        },
      });
    });
    return reply.code(200).send({ conversation });
  });

  app.get<{ Params: { id: string }; Querystring: unknown }>(
    "/conversations/:id/messages",
    async (request, reply) => {
      const id = uuidSchema.safeParse(request.params.id);
      const parsed = paginationSchema.safeParse(request.query);
      if (!id.success || !parsed.success) {
        return reply.code(400).send({ error: "Invalid request." });
      }
      const conversation = await db.conversation.findUnique({
        where: { id: id.data },
        select: { id: true, participantAId: true, participantBId: true },
      });
      if (!conversation) {
        return reply.code(404).send({ error: "Conversation not found." });
      }
      if (await isBlockedBetween(db, conversation.participantAId, conversation.participantBId)) {
        return reply.code(403).send({ error: "This conversation is unavailable." });
      }
      if (
        !canAccessConversation(
          request.authUser!.id,
          conversation.participantAId,
          conversation.participantBId,
        )
      ) {
        return reply.code(403).send({
          error: "You cannot access this conversation.",
        });
      }
      const { page, pageSize } = parsed.data;
      const where = { conversationId: id.data, status: "SENT" as const };
      const [messages, total] = await Promise.all([
        db.message.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          select: {
            id: true,
            senderId: true,
            body: true,
            createdAt: true,
          },
        }),
        db.message.count({ where }),
      ]);
      return {
        messages: messages.reverse(),
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    },
  );

  app.post<{ Params: { id: string }; Body: unknown }>(
    "/conversations/:id/messages",
    { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const id = uuidSchema.safeParse(request.params.id);
      const parsed = sendMessageSchema.safeParse(request.body);
      if (!id.success || !parsed.success) {
        return reply.code(400).send({ error: "Invalid message." });
      }
      const conversation = await db.conversation.findUnique({
        where: { id: id.data },
        select: {
          id: true,
          status: true,
          participantAId: true,
          participantBId: true,
        },
      });
      if (!conversation) {
        return reply.code(404).send({ error: "Conversation not found." });
      }
      if (await isBlockedBetween(db, conversation.participantAId, conversation.participantBId)) {
        return reply.code(403).send({ error: "Messaging is unavailable for this conversation." });
      }
      if (
        !canSendMessage(
          request.authUser!.id,
          conversation.participantAId,
          conversation.participantBId,
          conversation.status,
        )
      ) {
        return reply.code(403).send({
          error: "Messaging is unavailable for this conversation.",
        });
      }
      const recipientId =
        conversation.participantAId === request.authUser!.id
          ? conversation.participantBId
          : conversation.participantAId;
      const result = await db.$transaction(async (tx) => {
        const message = await tx.message.create({
          data: {
            conversationId: conversation.id,
            senderId: request.authUser!.id,
            body: parsed.data.body,
          },
          select: {
            id: true,
            conversationId: true,
            senderId: true,
            body: true,
            createdAt: true,
          },
        });
        await tx.conversation.update({
          where: { id: conversation.id },
          data: { updatedAt: new Date() },
        });
        await tx.notification.create({
          data: {
            userId: recipientId,
            type: "MESSAGE_RECEIVED",
            title: "New message",
            body: "You received a new message in CHANGE V.",
            targetType: "conversation",
            targetId: conversation.id,
          },
        });
        return message;
      });
      return reply.code(201).send({ message: result });
    },
  );

  app.post<{ Params: { id: string } }>("/conversations/:id/close", async (request, reply) => {
    const id = uuidSchema.safeParse(request.params.id);
    if (!id.success) {
      return reply.code(400).send({ error: "Invalid conversation id." });
    }
    const conversation = await db.conversation.findUnique({
      where: { id: id.data },
    });
    if (!conversation) {
      return reply.code(404).send({ error: "Conversation not found." });
    }
    if (
      !canAccessConversation(
        request.authUser!.id,
        conversation.participantAId,
        conversation.participantBId,
      )
    ) {
      return reply.code(403).send({
        error: "You cannot close this conversation.",
      });
    }
    const updated = await db.conversation.update({
      where: { id: conversation.id },
      data: { status: "CLOSED" },
      select: { id: true, status: true },
    });
    return { conversation: updated };
  });
}
