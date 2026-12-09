import "dotenv/config";
import { buildApp } from "./app.js";
import { prisma } from "./db.js";

const port = Number(process.env.API_PORT ?? 4000);
const host = process.env.API_HOST ?? "0.0.0.0";
const app = await buildApp();

try {
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  await app.close();
  await prisma.$disconnect();
  process.exit(1);
}
