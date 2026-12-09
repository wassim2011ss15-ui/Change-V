import { Prisma, type PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";

const blockBody = z.object({ blockedUserId: z.string().uuid() });

export async function registerBlockRoutes(app: FastifyInstance, db: PrismaClient): Promise<void> {
  app.get("/blocks", async (request) => {
    const blocks = await db.block.findMany({
      where: { blockerId: request.authUser!.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        createdAt: true,
        blockedUser: {
          select: { id: true, profile: { select: { displayName: true, avatarUrl: true } } },
        },
      },
    });
    return { blocks };
  });

  app.post<{ Body: unknown }>(
    "/blocks",
    { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
    async (request, reply) => {
      const parsed = blockBody.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: "Invalid user to block." });
      const blockerId = request.authUser!.id;
      const blockedUserId = parsed.data.blockedUserId;
      if (blockerId === blockedUserId) {
        return reply.code(400).send({ error: "You cannot block yourself." });
      }
      const target = await db.user.findFirst({
        where: { id: blockedUserId, status: "ACTIVE" },
        select: { id: true },
      });
      if (!target) return reply.code(404).send({ error: "User not found." });

      try {
        const block = await db.$transaction(async (tx) => {
          const created = await tx.block.upsert({
            where: { blockerId_blockedUserId: { blockerId, blockedUserId } },
            create: { blockerId, blockedUserId },
            update: {},
            select: { id: true, blockerId: true, blockedUserId: true, createdAt: true },
          });
          await tx.friendship.deleteMany({
            where: {
              OR: [
                { userAId: blockerId, userBId: blockedUserId },
                { userAId: blockedUserId, userBId: blockerId },
              ],
            },
          });
          await tx.friendRequest.deleteMany({
            where: {
              OR: [
                { senderId: blockerId, recipientId: blockedUserId },
                { senderId: blockedUserId, recipientId: blockerId },
              ],
            },
          });
          await tx.exchangeProposal.updateMany({
            where: {
              status: "PENDING",
              OR: [
                { senderId: blockerId, recipientId: blockedUserId },
                { senderId: blockedUserId, recipientId: blockerId },
              ],
            },
            data: { status: "DECLINED" },
          });
          await tx.conversation.updateMany({
            where: {
              status: "OPEN",
              OR: [
                { participantAId: blockerId, participantBId: blockedUserId },
                { participantAId: blockedUserId, participantBId: blockerId },
              ],
            },
            data: { status: "CLOSED" },
          });
          return created;
        });
        return reply.code(201).send({ block });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          return reply.code(409).send({ error: "User is already blocked." });
        }
        throw error;
      }
    },
  );

  app.delete<{ Params: { userId: string } }>("/blocks/:userId", async (request, reply) => {
    const blockedUserId = z.string().uuid().safeParse(request.params.userId);
    if (!blockedUserId.success || blockedUserId.data === request.authUser!.id) {
      return reply.code(400).send({ error: "Invalid blocked user." });
    }
    const removed = await db.block.deleteMany({
      where: { blockerId: request.authUser!.id, blockedUserId: blockedUserId.data },
    });
    if (removed.count !== 1) return reply.code(404).send({ error: "Block not found." });
    return { unblocked: true };
  });
}
