CREATE TYPE "FriendRequestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');
CREATE TYPE "ExchangeProposalStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');
ALTER TYPE "NotificationType" ADD VALUE 'FRIEND_REQUEST';
ALTER TYPE "NotificationType" ADD VALUE 'FRIEND_REQUEST_ACCEPTED';
ALTER TYPE "NotificationType" ADD VALUE 'EXCHANGE_PROPOSAL';
ALTER TYPE "NotificationType" ADD VALUE 'EXCHANGE_PROPOSAL_DECIDED';

CREATE TABLE "FriendRequest" (
  "id" UUID NOT NULL,
  "senderId" UUID NOT NULL,
  "recipientId" UUID NOT NULL,
  "status" "FriendRequestStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FriendRequest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FriendRequest_pending_pair_key" ON "FriendRequest" (LEAST("senderId", "recipientId"), GREATEST("senderId", "recipientId")) WHERE "status" = 'PENDING';
ALTER TABLE "FriendRequest" ADD CONSTRAINT "FriendRequest_distinct_users_check" CHECK ("senderId" <> "recipientId");
CREATE INDEX "FriendRequest_recipientId_status_createdAt_idx" ON "FriendRequest"("recipientId", "status", "createdAt");
CREATE INDEX "FriendRequest_senderId_status_createdAt_idx" ON "FriendRequest"("senderId", "status", "createdAt");
ALTER TABLE "FriendRequest" ADD CONSTRAINT "FriendRequest_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FriendRequest" ADD CONSTRAINT "FriendRequest_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Friendship" (
  "id" UUID NOT NULL,
  "userAId" UUID NOT NULL,
  "userBId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Friendship_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Friendship_distinct_users_check" CHECK ("userAId" <> "userBId")
);
CREATE UNIQUE INDEX "Friendship_userAId_userBId_key" ON "Friendship"("userAId", "userBId");
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_ordered_pair_check" CHECK ("userAId" < "userBId");
CREATE INDEX "Friendship_userBId_createdAt_idx" ON "Friendship"("userBId", "createdAt");
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_userAId_fkey" FOREIGN KEY ("userAId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_userBId_fkey" FOREIGN KEY ("userBId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ExchangeProposal" (
  "id" UUID NOT NULL,
  "senderId" UUID NOT NULL,
  "recipientId" UUID NOT NULL,
  "senderOfferId" UUID NOT NULL,
  "recipientOfferId" UUID,
  "conversationId" UUID,
  "status" "ExchangeProposalStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ExchangeProposal_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ExchangeProposal_conversationId_key" ON "ExchangeProposal"("conversationId");
CREATE INDEX "ExchangeProposal_recipientId_status_createdAt_idx" ON "ExchangeProposal"("recipientId", "status", "createdAt");
CREATE INDEX "ExchangeProposal_senderId_status_createdAt_idx" ON "ExchangeProposal"("senderId", "status", "createdAt");
ALTER TABLE "ExchangeProposal" ADD CONSTRAINT "ExchangeProposal_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExchangeProposal" ADD CONSTRAINT "ExchangeProposal_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExchangeProposal" ADD CONSTRAINT "ExchangeProposal_senderOfferId_fkey" FOREIGN KEY ("senderOfferId") REFERENCES "Offer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExchangeProposal" ADD CONSTRAINT "ExchangeProposal_recipientOfferId_fkey" FOREIGN KEY ("recipientOfferId") REFERENCES "Offer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ExchangeProposal" ADD CONSTRAINT "ExchangeProposal_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
