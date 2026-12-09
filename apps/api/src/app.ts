import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import { AuthTokenType, Prisma, UserRole, UserStatus, type PrismaClient } from "@prisma/client";
import { PLATFORMS } from "@change-v/shared";
import { prisma } from "./db.js";
import { createOpaqueToken, hashOpaqueToken, hashPassword, verifyPassword } from "./auth/crypto.js";
import { hasRequiredRole } from "./auth/permissions.js";
import { sendAuthEmail } from "./auth/mail.js";
import { z } from "zod";
import { registerOfferRoutes } from "./offers/routes.js";
import { registerMessagingRoutes } from "./messaging/routes.js";
import { registerSocialRoutes } from "./social/routes.js";

type EmailSender = typeof sendAuthEmail;
type AppOptions = {
  prismaClient?: PrismaClient;
  emailSender?: EmailSender;
  logger?: boolean;
};

type CredentialsBody = {
  email?: unknown;
  password?: unknown;
  displayName?: unknown;
};

type TokenBody = {
  token?: unknown;
};

const ACCESS_COOKIE = "cv_access";
const REFRESH_COOKIE = "cv_refresh";
const ACCESS_COOKIE_SECONDS = 10 * 60;
const DEFAULT_REFRESH_DAYS = 30;

function cookieOptions(path: string, maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: (process.env.NODE_ENV === "production" ? "none" : "strict") as "none" | "strict",
    path,
    maxAge,
  };
}

function normalizedEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

function validPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= 12 && value.length <= 128;
}

function refreshDays(): number {
  const value = Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? DEFAULT_REFRESH_DAYS);
  return Number.isInteger(value) && value >= 1 && value <= 90 ? value : DEFAULT_REFRESH_DAYS;
}

async function issueOneTimeToken(
  db: PrismaClient,
  userId: string,
  type: AuthTokenType,
  lifetimeMs: number,
): Promise<string> {
  await db.authToken.deleteMany({ where: { userId, type, consumedAt: null } });
  const rawToken = createOpaqueToken();
  await db.authToken.create({
    data: {
      userId,
      type,
      tokenHash: hashOpaqueToken(rawToken),
      expiresAt: new Date(Date.now() + lifetimeMs),
    },
  });
  return rawToken;
}

async function deliverLink(
  emailSender: EmailSender,
  email: string,
  subject: string,
  path: string,
  rawToken: string,
): Promise<void> {
  const baseUrl = (process.env.WEB_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const link = `${baseUrl}${path}?token=${encodeURIComponent(rawToken)}`;
  await emailSender({
    to: email,
    subject,
    text: `Use this one-time CHANGE V link. It expires soon: ${link}\nIf you did not request this, ignore this email.`,
    html: `<p>Use this one-time CHANGE V link. It expires soon:</p><p><a href="${link}">Continue securely</a></p><p>If you did not request this, ignore this email.</p>`,
  });
}

function readBody<T>(request: FastifyRequest): T {
  return (request.body ?? {}) as T;
}

function setAuthCookies(reply: FastifyReply, accessToken: string, refreshToken: string): void {
  reply.setCookie(ACCESS_COOKIE, accessToken, cookieOptions("/", ACCESS_COOKIE_SECONDS));
  reply.setCookie(
    REFRESH_COOKIE,
    refreshToken,
    cookieOptions("/auth", refreshDays() * 24 * 60 * 60),
  );
}

function clearAuthCookies(reply: FastifyReply): void {
  reply.clearCookie(ACCESS_COOKIE, cookieOptions("/", 0));
  reply.clearCookie(REFRESH_COOKIE, cookieOptions("/auth", 0));
}

async function createSession(
  db: PrismaClient,
  request: FastifyRequest,
  reply: FastifyReply,
  userId: string,
): Promise<void> {
  const refreshToken = createOpaqueToken();
  const expiresAt = new Date(Date.now() + refreshDays() * 24 * 60 * 60 * 1000);
  const session = await db.session.create({
    data: {
      userId,
      refreshTokenHash: hashOpaqueToken(refreshToken),
      expiresAt,
      userAgent: request.headers["user-agent"]?.slice(0, 500),
    },
  });
  const accessToken = await reply.jwtSign({ sub: userId, sid: session.id });
  setAuthCookies(reply, accessToken, refreshToken);
}

export async function buildApp(options: AppOptions = {}): Promise<FastifyInstance> {
  const db = options.prismaClient ?? prisma;
  const emailSender = options.emailSender ?? sendAuthEmail;
  const jwtSecret = process.env.JWT_ACCESS_SECRET;
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error("JWT_ACCESS_SECRET must contain at least 32 characters.");
  }

  const app = Fastify({ logger: options.logger ?? true });
  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error }, "Unhandled API request error");
    const statusCode =
      error.statusCode && error.statusCode >= 400 && error.statusCode < 500
        ? error.statusCode
        : 500;
    return reply.code(statusCode).send({
      error: statusCode === 500 ? "Internal server error." : "Request could not be processed.",
    });
  });
  app.decorateRequest("authUser", null);
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: (process.env.WEB_ORIGIN ?? "http://localhost:3000")
      .split(",")
      .map((origin) => origin.trim()),
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["content-type"],
  });
  await app.register(cookie);
  await app.register(jwt, {
    secret: jwtSecret,
    sign: { expiresIn: process.env.ACCESS_TOKEN_TTL ?? "10m" },
    cookie: { cookieName: ACCESS_COOKIE, signed: false },
  });
  await app.register(rateLimit, {
    global: true,
    max: 100,
    timeWindow: "15 minutes",
    errorResponseBuilder: () => ({
      statusCode: 429,
      error: "Too Many Requests",
      message: "Too many requests. Please try again later.",
    }),
  });

  // Deny by default: only routes explicitly marked public can skip authentication.
  app.addHook("preHandler", async (request, reply) => {
    const origin = request.headers.origin;
    const allowedOrigins = (process.env.WEB_ORIGIN ?? "http://localhost:3000")
      .split(",")
      .map((value) => value.trim());
    if (origin && !allowedOrigins.includes(origin)) {
      return reply.code(403).send({ error: "Request origin is not allowed." });
    }
    if (request.routeOptions.config.public === true) return;

    try {
      const claims = await request.jwtVerify<{ sub: string; sid: string }>({ onlyCookie: true });
      const [currentUser, session] = await Promise.all([
        db.user.findUnique({
          where: { id: claims.sub },
          select: { id: true, role: true, status: true },
        }),
        db.session.findUnique({
          where: { id: claims.sid },
          select: { userId: true, revokedAt: true, expiresAt: true },
        }),
      ]);
      if (
        !currentUser ||
        currentUser.status !== UserStatus.ACTIVE ||
        !session ||
        session.userId !== currentUser.id ||
        session.revokedAt ||
        session.expiresAt <= new Date()
      ) {
        clearAuthCookies(reply);
        return reply.code(401).send({ error: "Authentication required." });
      }
      request.authUser = { id: currentUser.id, role: currentUser.role };

      const allowedRoles = request.routeOptions.config.roles;
      if (allowedRoles && !hasRequiredRole(currentUser.role, allowedRoles)) {
        return reply
          .code(403)
          .send({ error: "You do not have permission to access this resource." });
      }
    } catch {
      clearAuthCookies(reply);
      return reply.code(401).send({ error: "Authentication required." });
    }
  });

  app.get("/health", { config: { public: true } }, async (_request, reply) => {
    try {
      await db.$queryRaw`SELECT 1`;
      return {
        status: "ok",
        database: "connected",
        service: "change-v-api",
        supportedPlatforms: PLATFORMS,
      };
    } catch {
      return reply.code(503).send({ status: "unavailable", database: "disconnected" });
    }
  });

  app.post<{ Body: CredentialsBody }>(
    "/auth/register",
    { config: { public: true, rateLimit: { max: 3, timeWindow: "1 hour" } } },
    async (request, reply) => {
      const body = readBody<CredentialsBody>(request);
      const email = normalizedEmail(body.email);
      if (
        !email ||
        !validPassword(body.password) ||
        typeof body.displayName !== "string" ||
        body.displayName.trim().length < 2 ||
        body.displayName.trim().length > 60
      ) {
        return reply.code(400).send({
          error:
            "Provide a valid email, a password of 12–128 characters, and a display name of 2–60 characters.",
        });
      }

      const passwordHash = await hashPassword(body.password);
      try {
        const user = await db.user.create({
          data: {
            email,
            passwordHash,
            authProvider: "password",
            profile: { create: { displayName: body.displayName.trim(), locale: "en" } },
          },
          select: { id: true, email: true },
        });
        const token = await issueOneTimeToken(
          db,
          user.id,
          AuthTokenType.EMAIL_VERIFICATION,
          24 * 60 * 60 * 1000,
        );
        try {
          await deliverLink(
            emailSender,
            email,
            "Confirm your CHANGE V email",
            "/auth/verify-email",
            token,
          );
        } catch (error) {
          request.log.error({ err: error }, "Unable to send verification email");
        }
        return reply.code(201).send({
          message: "Account created. Check your email for the verification link before signing in.",
          email: user.email,
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          return reply.code(409).send({ error: "An account with this email already exists." });
        }
        throw error;
      }
    },
  );

  app.post<{ Body: CredentialsBody }>(
    "/auth/login",
    { config: { public: true, rateLimit: { max: 5, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const body = readBody<CredentialsBody>(request);
      const email = normalizedEmail(body.email);
      if (!email || typeof body.password !== "string") {
        return reply.code(400).send({ error: "Invalid email or password." });
      }
      const user = await db.user.findUnique({ where: { email } });
      const passwordMatches = user?.passwordHash
        ? await verifyPassword(user.passwordHash, body.password)
        : false;
      if (!user || !passwordMatches)
        return reply.code(401).send({ error: "Invalid email or password." });
      if (user.status !== UserStatus.ACTIVE)
        return reply.code(403).send({ error: "This account is unavailable." });
      if (!user.emailVerifiedAt)
        return reply.code(403).send({ error: "Please verify your email before signing in." });

      await createSession(db, request, reply, user.id);
      return {
        user: { id: user.id, email: user.email, role: user.role },
        message: "Signed in successfully.",
      };
    },
  );

  app.post(
    "/auth/refresh",
    { config: { public: true, rateLimit: { max: 10, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const currentToken = request.cookies[REFRESH_COOKIE];
      if (!currentToken) return reply.code(401).send({ error: "Refresh session is invalid." });

      const now = new Date();
      const session = await db.session.findUnique({
        where: { refreshTokenHash: hashOpaqueToken(currentToken) },
      });
      if (!session || session.revokedAt || session.expiresAt <= now) {
        clearAuthCookies(reply);
        return reply.code(401).send({ error: "Refresh session is invalid." });
      }
      const user = await db.user.findUnique({
        where: { id: session.userId },
        select: { id: true, role: true, status: true, email: true, emailVerifiedAt: true },
      });
      if (!user || user.status !== UserStatus.ACTIVE || !user.emailVerifiedAt) {
        clearAuthCookies(reply);
        return reply.code(401).send({ error: "Refresh session is invalid." });
      }

      const nextRefreshToken = createOpaqueToken();
      const rotated = await db.session.updateMany({
        where: {
          id: session.id,
          refreshTokenHash: session.refreshTokenHash,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          refreshTokenHash: hashOpaqueToken(nextRefreshToken),
          lastUsedAt: now,
        },
      });
      if (rotated.count !== 1) {
        clearAuthCookies(reply);
        return reply.code(401).send({ error: "Refresh session has already been rotated." });
      }
      const accessToken = await reply.jwtSign({ sub: user.id, sid: session.id });
      setAuthCookies(reply, accessToken, nextRefreshToken);
      return { message: "Session refreshed." };
    },
  );

  app.post(
    "/auth/logout",
    { config: { public: true, rateLimit: { max: 20, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const currentToken = request.cookies[REFRESH_COOKIE];
      if (currentToken) {
        await db.session.updateMany({
          where: { refreshTokenHash: hashOpaqueToken(currentToken), revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      clearAuthCookies(reply);
      return { message: "Signed out." };
    },
  );

  app.get("/auth/me", async (request) => {
    const user = await db.user.findUnique({
      where: { id: request.authUser!.id },
      select: {
        id: true,
        email: true,
        role: true,
        emailVerifiedAt: true,
        profile: { select: { displayName: true } },
      },
    });
    return { user };
  });

  app.post<{ Body: TokenBody }>(
    "/auth/verify-email",
    { config: { public: true, rateLimit: { max: 8, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const token = readBody<TokenBody>(request).token;
      if (typeof token !== "string" || token.length < 20)
        return reply.code(400).send({ error: "Invalid or expired link." });
      const now = new Date();
      const record = await db.authToken.findFirst({
        where: {
          tokenHash: hashOpaqueToken(token),
          type: AuthTokenType.EMAIL_VERIFICATION,
          consumedAt: null,
          expiresAt: { gt: now },
        },
      });
      if (!record) return reply.code(400).send({ error: "Invalid or expired link." });
      const consumed = await db.authToken.updateMany({
        where: { id: record.id, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) return reply.code(400).send({ error: "Invalid or expired link." });
      await db.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: now } });
      return { message: "Email verified. You can now sign in." };
    },
  );

  app.post<{ Body: CredentialsBody }>(
    "/auth/verification/resend",
    { config: { public: true, rateLimit: { max: 3, timeWindow: "1 hour" } } },
    async (request) => {
      const email = normalizedEmail(readBody<CredentialsBody>(request).email);
      if (email) {
        const user = await db.user.findUnique({ where: { email } });
        if (user && !user.emailVerifiedAt) {
          const token = await issueOneTimeToken(
            db,
            user.id,
            AuthTokenType.EMAIL_VERIFICATION,
            24 * 60 * 60 * 1000,
          );
          try {
            await deliverLink(
              emailSender,
              email,
              "Confirm your CHANGE V email",
              "/auth/verify-email",
              token,
            );
          } catch (error) {
            request.log.error({ err: error }, "Unable to resend verification email");
          }
        }
      }
      return { message: "If the account needs verification, an email will be sent." };
    },
  );

  app.post<{ Body: CredentialsBody }>(
    "/auth/forgot-password",
    { config: { public: true, rateLimit: { max: 3, timeWindow: "15 minutes" } } },
    async (request) => {
      const email = normalizedEmail(readBody<CredentialsBody>(request).email);
      if (email) {
        const user = await db.user.findUnique({ where: { email } });
        if (user?.passwordHash) {
          const token = await issueOneTimeToken(
            db,
            user.id,
            AuthTokenType.PASSWORD_RESET,
            30 * 60 * 1000,
          );
          try {
            await deliverLink(
              emailSender,
              email,
              "Reset your CHANGE V password",
              "/auth/reset-password",
              token,
            );
          } catch (error) {
            request.log.error({ err: error }, "Unable to send password reset email");
          }
        }
      }
      return { message: "If an account exists for that email, a reset link will be sent." };
    },
  );

  app.post<{ Body: CredentialsBody & TokenBody }>(
    "/auth/reset-password",
    { config: { public: true, rateLimit: { max: 5, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const body = readBody<CredentialsBody & TokenBody>(request);
      if (
        typeof body.token !== "string" ||
        body.token.length < 20 ||
        !validPassword(body.password)
      ) {
        return reply
          .code(400)
          .send({ error: "Provide a valid reset link and a password of 12–128 characters." });
      }
      const now = new Date();
      const record = await db.authToken.findFirst({
        where: {
          tokenHash: hashOpaqueToken(body.token),
          type: AuthTokenType.PASSWORD_RESET,
          consumedAt: null,
          expiresAt: { gt: now },
        },
      });
      if (!record) return reply.code(400).send({ error: "Invalid or expired link." });
      const passwordHash = await hashPassword(body.password);
      const resetApplied = await db.$transaction(async (tx) => {
        const consumed = await tx.authToken.updateMany({
          where: { id: record.id, consumedAt: null, expiresAt: { gt: now } },
          data: { consumedAt: now },
        });
        if (consumed.count !== 1) return false;
        await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
        await tx.session.updateMany({
          where: { userId: record.userId, revokedAt: null },
          data: { revokedAt: now },
        });
        await tx.authToken.updateMany({
          where: { userId: record.userId, type: AuthTokenType.PASSWORD_RESET, consumedAt: null },
          data: { consumedAt: now },
        });
        return true;
      });
      if (!resetApplied) return reply.code(400).send({ error: "Invalid or expired link." });
      return { message: "Password updated. Sign in with your new password." };
    },
  );

  app.get(
    "/moderation/reports",
    { config: { roles: [UserRole.MODERATOR, UserRole.ADMIN] } },
    async () => ({
      reports: await db.report.findMany({
        where: { status: { in: ["OPEN", "REVIEWING"] } },
        orderBy: { createdAt: "asc" },
        take: 50,
      }),
    }),
  );

  app.patch<{ Params: { id: string }; Body: unknown }>(
    "/moderation/reports/:id",
    {
      config: {
        roles: [UserRole.MODERATOR, UserRole.ADMIN],
        rateLimit: { max: 30, timeWindow: "1 hour" },
      },
    },
    async (request, reply) => {
      const id = z.string().uuid().safeParse(request.params.id);
      const parsed = z
        .object({
          status: z.enum(["REVIEWING", "ACTIONED", "DISMISSED"]),
          action: z
            .enum([
              "WARNING",
              "HIDE_CONTENT",
              "REMOVE_CONTENT",
              "SUSPEND_USER",
              "RESTORE_CONTENT",
              "DISMISS_REPORT",
            ])
            .optional(),
          reason: z.string().trim().min(5).max(1000),
        })
        .safeParse(request.body);
      if (!id.success || !parsed.success)
        return reply.code(400).send({ error: "Invalid moderation decision." });
      const report = await db.report.findUnique({
        where: { id: id.data },
        select: { id: true, targetType: true, targetId: true, status: true },
      });
      if (!report || !["OPEN", "REVIEWING"].includes(report.status)) {
        return reply.code(404).send({ error: "Open report not found." });
      }
      const { status, action, reason } = parsed.data;
      if (status === "REVIEWING" && action)
        return reply.code(400).send({ error: "A review assignment cannot include an action." });
      if (status === "ACTIONED" && (!action || action === "DISMISS_REPORT")) {
        return reply
          .code(400)
          .send({ error: "Choose a moderation action for an actioned report." });
      }
      if (status === "DISMISSED" && action && action !== "DISMISS_REPORT") {
        return reply.code(400).send({ error: "A dismissed report cannot apply a content action." });
      }
      const selectedAction = status === "DISMISSED" ? "DISMISS_REPORT" : action;
      if (selectedAction === "WARNING" || selectedAction === "SUSPEND_USER") {
        if (report.targetType !== "USER")
          return reply.code(400).send({ error: "This action requires a user report." });
      }
      if (
        selectedAction === "HIDE_CONTENT" ||
        selectedAction === "REMOVE_CONTENT" ||
        selectedAction === "RESTORE_CONTENT"
      ) {
        if (report.targetType !== "OFFER" && report.targetType !== "MESSAGE") {
          return reply
            .code(400)
            .send({ error: "This action requires an offer or message report." });
        }
      }

      try {
        const result = await db.$transaction(async (tx) => {
          if (selectedAction === "WARNING") {
            await tx.notification.create({
              data: {
                userId: report.targetId,
                type: "MODERATION_UPDATE",
                title: "Account warning",
                body: "A moderator issued a warning about activity on your account.",
                targetType: "moderation-report",
                targetId: report.id,
              },
            });
          } else if (selectedAction === "SUSPEND_USER") {
            const changed = await tx.user.updateMany({
              where: { id: report.targetId, status: "ACTIVE" },
              data: { status: "SUSPENDED" },
            });
            if (changed.count !== 1) throw new Error("The reported user is no longer active.");
            await tx.session.updateMany({
              where: { userId: report.targetId, revokedAt: null },
              data: { revokedAt: new Date() },
            });
          } else if (
            selectedAction === "HIDE_CONTENT" ||
            selectedAction === "REMOVE_CONTENT" ||
            selectedAction === "RESTORE_CONTENT"
          ) {
            if (report.targetType === "OFFER") {
              const data =
                selectedAction === "HIDE_CONTENT"
                  ? { status: "PAUSED" as const }
                  : selectedAction === "REMOVE_CONTENT"
                    ? { status: "REMOVED" as const }
                    : { status: "PUBLISHED" as const };
              const where: Prisma.OfferWhereInput =
                selectedAction === "RESTORE_CONTENT"
                  ? { id: report.targetId, status: { in: ["PAUSED", "REMOVED"] } }
                  : { id: report.targetId, status: "PUBLISHED" };
              const changed = await tx.offer.updateMany({ where, data });
              if (changed.count !== 1) throw new Error("The reported offer could not be changed.");
            } else {
              const data =
                selectedAction === "HIDE_CONTENT"
                  ? { status: "HIDDEN" as const }
                  : selectedAction === "REMOVE_CONTENT"
                    ? { status: "DELETED" as const }
                    : { status: "SENT" as const };
              const where: Prisma.MessageWhereInput =
                selectedAction === "RESTORE_CONTENT"
                  ? { id: report.targetId, status: { in: ["HIDDEN", "DELETED"] } }
                  : { id: report.targetId, status: "SENT" };
              const changed = await tx.message.updateMany({ where, data });
              if (changed.count !== 1)
                throw new Error("The reported message could not be changed.");
            }
          }
          if (selectedAction && selectedAction !== "DISMISS_REPORT") {
            await tx.moderationAction.create({
              data: {
                moderatorId: request.authUser!.id,
                reportId: report.id,
                targetType: report.targetType,
                targetId: report.targetId,
                action: selectedAction,
                reason,
              },
            });
          }
          await tx.auditLog.create({
            data: {
              actorId: request.authUser!.id,
              action: selectedAction ?? "REPORT_REVIEW_STARTED",
              targetType: "REPORT",
              targetId: report.id,
            },
          });
          return tx.report.update({
            where: { id: report.id },
            data: {
              status,
              assigneeId: request.authUser!.id,
              resolvedAt: status === "REVIEWING" ? null : new Date(),
            },
            select: { id: true, status: true, assigneeId: true, resolvedAt: true },
          });
        });
        return { report: result };
      } catch (error) {
        if (error instanceof Error && error.message.includes("could not be changed")) {
          return reply.code(409).send({ error: error.message });
        }
        if (error instanceof Error && error.message.includes("no longer active")) {
          return reply.code(409).send({ error: error.message });
        }
        throw error;
      }
    },
  );

  await registerOfferRoutes(app, db);
  await registerMessagingRoutes(app, db);
  await registerSocialRoutes(app, db);

  app.get("/admin/users", { config: { roles: [UserRole.ADMIN] } }, async () => ({
    users: await db.user.findMany({
      select: { id: true, email: true, role: true, status: true, createdAt: true },
      take: 100,
      orderBy: { createdAt: "desc" },
    }),
  }));

  return app;
}
