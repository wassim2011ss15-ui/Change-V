import { UserRole, type PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";

const reportId = z.string().uuid();
const paging = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
const actionBody = z.object({
  action: z.enum(["WARNING", "HIDE_CONTENT", "REMOVE_CONTENT", "SUSPEND_USER", "DISMISS_REPORT"]),
  reason: z.string().trim().min(5).max(1000),
});

export async function registerModerationRoutes(
  app: FastifyInstance,
  db: PrismaClient,
): Promise<void> {
  const moderatorConfig = { config: { roles: [UserRole.MODERATOR, UserRole.ADMIN] } };

  app.get<{ Querystring: unknown }>(
    "/moderation/reports",
    moderatorConfig,
    async (request, reply) => {
      const parsed = paging
        .extend({
          status: z.enum(["OPEN", "REVIEWING", "ACTIONED", "DISMISSED"]).optional(),
        })
        .safeParse(request.query);
      if (!parsed.success) return reply.code(400).send({ error: "Invalid report filters." });
      const { page, pageSize, status } = parsed.data;
      const where = status ? { status } : { status: { in: ["OPEN", "REVIEWING"] as const } };
      const [reports, total] = await Promise.all([
        db.report.findMany({
          where,
          orderBy: { createdAt: "asc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          select: {
            id: true,
            targetType: true,
            targetId: true,
            reason: true,
            details: true,
            status: true,
            createdAt: true,
            resolvedAt: true,
            reporter: { select: { id: true, profile: { select: { displayName: true } } } },
            assignee: { select: { id: true, profile: { select: { displayName: true } } } },
          },
        }),
        db.report.count({ where }),
      ]);
      return {
        reports,
        pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      };
    },
  );

  app.patch<{ Params: { id: string } }>(
    "/moderation/reports/:id/assign",
    moderatorConfig,
    async (request, reply) => {
      const id = reportId.safeParse(request.params.id);
      if (!id.success) return reply.code(400).send({ error: "Invalid report id." });
      const moderatorId = request.authUser!.id;
      const changed = await db.report.updateMany({
        where: { id: id.data, status: { in: ["OPEN", "REVIEWING"] } },
        data: { assigneeId: moderatorId, status: "REVIEWING" },
      });
      if (changed.count !== 1) return reply.code(404).send({ error: "Open report not found." });
      await db.auditLog.create({
        data: {
          actorId: moderatorId,
          action: "REPORT_ASSIGNED",
          targetType: "REPORT",
          targetId: id.data,
        },
      });
      return { assigned: true };
    },
  );

  app.post<{ Params: { id: string }; Body: unknown }>(
    "/moderation/reports/:id/actions",
    {
      ...moderatorConfig,
      config: { ...moderatorConfig.config, rateLimit: { max: 20, timeWindow: "1 hour" } },
    },
    async (request, reply) => {
      const id = reportId.safeParse(request.params.id);
      const parsed = actionBody.safeParse(request.body);
      if (!id.success || !parsed.success)
        return reply.code(400).send({ error: "Invalid moderation action." });
      const moderatorId = request.authUser!.id;
      const report = await db.report.findFirst({
        where: { id: id.data, status: { in: ["OPEN", "REVIEWING"] } },
        select: { id: true, targetType: true, targetId: true },
      });
      if (!report) return reply.code(404).send({ error: "Open report not found." });
      const { action, reason } = parsed.data;
      if (action === "DISMISS_REPORT") {
        await db.$transaction(async (tx) => {
          await tx.report.update({
            where: { id: report.id },
            data: { status: "DISMISSED", assigneeId: moderatorId, resolvedAt: new Date() },
          });
          await tx.moderationAction.create({
            data: {
              moderatorId,
              reportId: report.id,
              targetType: report.targetType,
              targetId: report.targetId,
              action,
              reason,
            },
          });
          await tx.auditLog.create({
            data: {
              actorId: moderatorId,
              action: "REPORT_DISMISSED",
              targetType: report.targetType,
              targetId: report.targetId,
            },
          });
        });
        return { actioned: true, status: "DISMISSED" };
      }

      if (action === "WARNING") {
        await db.$transaction(async (tx) => {
          await tx.report.update({
            where: { id: report.id },
            data: { status: "ACTIONED", assigneeId: moderatorId, resolvedAt: new Date() },
          });
          await tx.moderationAction.create({
            data: {
              moderatorId,
              reportId: report.id,
              targetType: report.targetType,
              targetId: report.targetId,
              action,
              reason,
            },
          });
          await tx.auditLog.create({
            data: {
              actorId: moderatorId,
              action: "MODERATION_WARNING",
              targetType: report.targetType,
              targetId: report.targetId,
            },
          });
        });
        return { actioned: true, status: "ACTIONED" };
      }

      if (action === "SUSPEND_USER") {
        if (report.targetType !== "USER" || report.targetId === moderatorId) {
          return reply
            .code(400)
            .send({ error: "This action is not valid for the reported target." });
        }
        const target = await db.user.findUnique({
          where: { id: report.targetId },
          select: { id: true, role: true },
        });
        if (!target) return reply.code(404).send({ error: "Reported user not found." });
        if (target.role === UserRole.ADMIN && request.authUser!.role !== UserRole.ADMIN) {
          return reply.code(403).send({ error: "Only an admin can suspend another admin." });
        }
        await db.$transaction(async (tx) => {
          await tx.user.update({ where: { id: target.id }, data: { status: "SUSPENDED" } });
          await tx.session.updateMany({
            where: { userId: target.id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
          await tx.report.update({
            where: { id: report.id },
            data: { status: "ACTIONED", assigneeId: moderatorId, resolvedAt: new Date() },
          });
          await tx.moderationAction.create({
            data: {
              moderatorId,
              reportId: report.id,
              targetType: report.targetType,
              targetId: report.targetId,
              action,
              reason,
            },
          });
          await tx.auditLog.create({
            data: {
              actorId: moderatorId,
              action: "USER_SUSPENDED",
              targetType: "USER",
              targetId: target.id,
            },
          });
          await tx.notification.create({
            data: {
              userId: target.id,
              type: "MODERATION_UPDATE",
              title: "Account status update",
              body: "Your account has been suspended following a moderation review.",
            },
          });
        });
        return { actioned: true, status: "ACTIONED" };
      }

      if (report.targetType === "OFFER") {
        const status = action === "HIDE_CONTENT" ? "PAUSED" : "REMOVED";
        const updated = await db.offer.updateMany({
          where: { id: report.targetId },
          data: { status },
        });
        if (updated.count !== 1)
          return reply.code(404).send({ error: "Reported offer not found." });
      } else if (report.targetType === "MESSAGE") {
        const status = action === "HIDE_CONTENT" ? "HIDDEN" : "DELETED";
        const updated = await db.message.updateMany({
          where: { id: report.targetId },
          data: { status },
        });
        if (updated.count !== 1)
          return reply.code(404).send({ error: "Reported message not found." });
      } else if (action !== "WARNING") {
        return reply.code(400).send({ error: "This action is not valid for the reported target." });
      }

      await db.$transaction(async (tx) => {
        await tx.report.update({
          where: { id: report.id },
          data: { status: "ACTIONED", assigneeId: moderatorId, resolvedAt: new Date() },
        });
        await tx.moderationAction.create({
          data: {
            moderatorId,
            reportId: report.id,
            targetType: report.targetType,
            targetId: report.targetId,
            action,
            reason,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: moderatorId,
            action: "MODERATION_" + action,
            targetType: report.targetType,
            targetId: report.targetId,
          },
        });
      });
      return { actioned: true, status: "ACTIONED" };
    },
  );
}
