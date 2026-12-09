CREATE TABLE "Block" (
  "id" UUID NOT NULL,
  "blockerId" UUID NOT NULL,
  "blockedUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Block_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Block_distinct_users_check" CHECK ("blockerId" <> "blockedUserId")
);

CREATE UNIQUE INDEX "Block_blockerId_blockedUserId_key"
  ON "Block"("blockerId", "blockedUserId");
CREATE INDEX "Block_blockedUserId_createdAt_idx"
  ON "Block"("blockedUserId", "createdAt");

ALTER TABLE "Block" ADD CONSTRAINT "Block_blockerId_fkey"
  FOREIGN KEY ("blockerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Block" ADD CONSTRAINT "Block_blockedUserId_fkey"
  FOREIGN KEY ("blockedUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
