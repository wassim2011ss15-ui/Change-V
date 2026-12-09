import Fastify from "fastify";
import { PLATFORMS } from "@change-v/shared";

const app = Fastify({ logger: true });
const port = Number(process.env.API_PORT ?? 4000);
const host = process.env.API_HOST ?? "0.0.0.0";

app.get("/health", async () => ({
  status: "ok",
  service: "change-v-api",
  supportedPlatforms: PLATFORMS,
}));

try {
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
