import Fastify from "fastify";
import { PLATFORMS } from "@change-v/shared";
import { prisma } from "./db.js";

const app = Fastify({ logger: true });
const port = Number(process.env.API_PORT ?? 4000);
const host = process.env.API_HOST ?? "0.0.0.0";

app.get("/health", async (_request, reply) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      status: "ok",
      database: "connected",
      service: "change-v-api",
      supportedPlatforms: PLATFORMS,
    };
  } catch {
    return reply.code(503).send({
      status: "unavailable",
      database: "disconnected",
      service: "change-v-api",
    });
  }
});

try {
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  await prisma.$disconnect();
  process.exit(1);
}
