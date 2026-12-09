import type { PrismaClient } from "@prisma/client";

export async function isBlockedBetween(
  db: Pick<PrismaClient, "block">,
  firstUserId: string,
  secondUserId: string,
): Promise<boolean> {
  if (firstUserId === secondUserId) return false;
  return Boolean(
    await db.block.findFirst({
      where: {
        OR: [
          { blockerId: firstUserId, blockedUserId: secondUserId },
          { blockerId: secondUserId, blockedUserId: firstUserId },
        ],
      },
      select: { id: true },
    }),
  );
}
