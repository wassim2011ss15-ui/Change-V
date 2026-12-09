import { Prisma, type PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { areOffersCompatible, canManageOffer, normalizeOfferPair } from "./matching.js";

const platformSchema = z.enum(["efootball", "freefire", "instagram", "tiktok", "facebook"]);
const platformToDb = {
  efootball: "EFOOTBALL",
  freefire: "FREE_FIRE",
  instagram: "INSTAGRAM",
  tiktok: "TIKTOK",
  facebook: "FACEBOOK",
} as const;
const platformFromDb = {
  EFOOTBALL: "efootball",
  FREE_FIRE: "freefire",
  INSTAGRAM: "instagram",
  TIKTOK: "tiktok",
  FACEBOOK: "facebook",
} as const;

const createOfferSchema = z.object({
  platform: platformSchema,
  desiredPlatform: platformSchema.optional(),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000),
  termsAcknowledged: z.literal(true),
});
const updateOfferSchema = z
  .object({
    desiredPlatform: platformSchema.nullable().optional(),
    title: z.string().trim().min(3).max(120).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    status: z.enum(["PUBLISHED", "PAUSED", "CLOSED"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0);
const listQuerySchema = z.object({
  platform: platformSchema.optional(),
  desiredPlatform: platformSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export async function registerOfferRoutes(app: FastifyInstance, db: PrismaClient): Promise<void> {
  app.get<{ Querystring: unknown }>("/offers", async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid offer filters." });
    }

    const { platform, desiredPlatform, page, pageSize } = parsed.data;
    const userId = request.authUser!.id;
    const blockRows = await db.block.findMany({
      where: { OR: [{ blockerId: userId }, { blockedUserId: userId }] },
      select: { blockerId: true, blockedUserId: true },
    });
    const blockedIds = blockRows.map((row) =>
      row.blockerId === userId ? row.blockedUserId : row.blockerId,
    );
    const where: Prisma.OfferWhereInput = {
      ownerId: { notIn: [userId, ...blockedIds] },
      status: "PUBLISHED",
      ...(platform ? { platform: platformToDb[platform] } : {}),
      ...(desiredPlatform ? { desiredPlatform: platformToDb[desiredPlatform] } : {}),
    };
    const [offers, total] = await Promise.all([
      db.offer.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          platform: true,
          desiredPlatform: true,
          title: true,
          description: true,
          status: true,
          createdAt: true,
          owner: {
            select: {
              id: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      }),
      db.offer.count({ where }),
    ]);

    return {
      offers: offers.map((offer) => ({
        ...offer,
        platform: platformFromDb[offer.platform],
        desiredPlatform: offer.desiredPlatform ? platformFromDb[offer.desiredPlatform] : null,
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  });

  app.get<{ Params: { id: string } }>("/offers/:id", async (request, reply) => {
    const id = z.string().uuid().safeParse(request.params.id);
    if (!id.success) {
      return reply.code(400).send({ error: "Invalid offer id." });
    }

    const offer = await db.offer.findUnique({
      where: { id: id.data },
      select: {
        id: true,
        ownerId: true,
        platform: true,
        desiredPlatform: true,
        title: true,
        description: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        owner: {
          select: {
            id: true,
            profile: { select: { displayName: true } },
          },
        },
      },
    });
    if (
      !offer ||
      (offer.status !== "PUBLISHED" && !canManageOffer(request.authUser!.id, offer.ownerId))
    ) {
      return reply.code(404).send({ error: "Offer not found." });
    }

    return {
      offer: {
        ...offer,
        platform: platformFromDb[offer.platform],
        desiredPlatform: offer.desiredPlatform ? platformFromDb[offer.desiredPlatform] : null,
      },
    };
  });

  app.post<{ Body: unknown }>("/offers", async (request, reply) => {
    const parsed = createOfferSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: "Invalid offer details or missing policy acknowledgement.",
      });
    }

    const data = parsed.data;
    const offer = await db.offer.create({
      data: {
        ownerId: request.authUser!.id,
        platform: platformToDb[data.platform],
        desiredPlatform: data.desiredPlatform ? platformToDb[data.desiredPlatform] : null,
        title: data.title,
        description: data.description,
        status: "PUBLISHED",
      },
    });
    return reply.code(201).send({ offer });
  });

  app.patch<{ Params: { id: string }; Body: unknown }>("/offers/:id", async (request, reply) => {
    const id = z.string().uuid().safeParse(request.params.id);
    const parsed = updateOfferSchema.safeParse(request.body);
    if (!id.success || !parsed.success) {
      return reply.code(400).send({ error: "Invalid offer update." });
    }

    const existing = await db.offer.findUnique({
      where: { id: id.data },
      select: { id: true, ownerId: true },
    });
    if (!existing) {
      return reply.code(404).send({ error: "Offer not found." });
    }
    if (!canManageOffer(request.authUser!.id, existing.ownerId)) {
      return reply.code(403).send({ error: "You can only edit your own offers." });
    }

    const data = parsed.data;
    const offer = await db.offer.update({
      where: { id: id.data },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.desiredPlatform !== undefined
          ? {
              desiredPlatform: data.desiredPlatform ? platformToDb[data.desiredPlatform] : null,
            }
          : {}),
      },
    });
    return { offer };
  });

  app.delete<{ Params: { id: string } }>("/offers/:id", async (request, reply) => {
    const id = z.string().uuid().safeParse(request.params.id);
    if (!id.success) {
      return reply.code(400).send({ error: "Invalid offer id." });
    }

    const existing = await db.offer.findUnique({
      where: { id: id.data },
      select: { id: true, ownerId: true },
    });
    if (!existing) {
      return reply.code(404).send({ error: "Offer not found." });
    }
    if (!canManageOffer(request.authUser!.id, existing.ownerId)) {
      return reply.code(403).send({ error: "You can only delete your own offers." });
    }

    const offer = await db.offer.update({
      where: { id: id.data },
      data: { status: "REMOVED" },
    });
    return { offer };
  });

  app.post<{ Params: { id: string } }>("/offers/:id/matches", async (request, reply) => {
    const id = z.string().uuid().safeParse(request.params.id);
    if (!id.success) {
      return reply.code(400).send({ error: "Invalid offer id." });
    }

    const ownOffer = await db.offer.findUnique({ where: { id: id.data } });
    if (!ownOffer || ownOffer.status !== "PUBLISHED") {
      return reply.code(404).send({ error: "Published offer not found." });
    }
    if (!canManageOffer(request.authUser!.id, ownOffer.ownerId)) {
      return reply.code(403).send({ error: "You can only find matches for your own offers." });
    }
    if (!ownOffer.desiredPlatform) {
      return { matches: [] };
    }

    const blockRows = await db.block.findMany({
      where: {
        OR: [
          { blockerId: ownOffer.ownerId },
          { blockedUserId: ownOffer.ownerId },
        ],
      },
      select: { blockerId: true, blockedUserId: true },
    });
    const blockedIds = blockRows.map((row) =>
      row.blockerId === ownOffer.ownerId ? row.blockedUserId : row.blockerId,
    );
    const candidates = await db.offer.findMany({
      where: {
        ownerId: { not: ownOffer.ownerId, notIn: blockedIds },
        status: "PUBLISHED",
        platform: ownOffer.desiredPlatform,
        desiredPlatform: ownOffer.platform,
      },
      take: 50,
      orderBy: { createdAt: "desc" },
    });
    const compatible = candidates.filter((candidate) => areOffersCompatible(ownOffer, candidate));
    const matches = await Promise.all(
      compatible.map(async (candidate) => {
        const pair = normalizeOfferPair(ownOffer.id, candidate.id);
        try {
          return await db.match.create({
            data: {
              requesterId: request.authUser!.id,
              offerAId: pair.offerAId,
              offerBId: pair.offerBId,
            },
            select: {
              id: true,
              offerAId: true,
              offerBId: true,
              status: true,
              createdAt: true,
            },
          });
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            return null;
          }
          throw error;
        }
      }),
    );
    return { matches: matches.filter((match) => match !== null) };
  });
}
