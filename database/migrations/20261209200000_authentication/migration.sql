CREATE TYPE "UserRole" AS ENUM ('USER', 'MODERATOR', 'ADMIN');
CREATE TYPE "AuthTokenType" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');

ALTER TABLE "User"
  ADD COLUMN "email" VARCHAR(320),
  ADD COLUMN "passwordHash" VARCHAR(255),
  ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'USER';

ALTER TABLE "Session" RENAME COLUMN "sessionSecretHash" TO "refreshTokenHash";
ALTER INDEX "Session_sessionSecretHash_key" RENAME TO "Session_refreshTokenHash_key";
ALTER TABLE "Session"
  ADD COLUMN "lastUsedAt" TIMESTAMP(3),
  ADD COLUMN "userAgent" VARCHAR(500);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

CREATE TABLE "AuthToken" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "tokenHash" VARCHAR(64) NOT NULL,
  "type" "AuthTokenType" NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuthToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AuthToken_tokenHash_key" ON "AuthToken"("tokenHash");
CREATE INDEX "AuthToken_userId_type_expiresAt_idx" ON "AuthToken"("userId", "type", "expiresAt");
ALTER TABLE "AuthToken" ADD CONSTRAINT "AuthToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
