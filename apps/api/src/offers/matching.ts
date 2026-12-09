import type { Offer } from "@prisma/client";

type MatchableOffer = Pick<
  Offer,
  "id" | "ownerId" | "platform" | "desiredPlatform" | "status"
>;

export function areOffersCompatible(
  a: MatchableOffer,
  b: MatchableOffer,
): boolean {
  return (
    a.id !== b.id &&
    a.ownerId !== b.ownerId &&
    a.status === "PUBLISHED" &&
    b.status === "PUBLISHED" &&
    a.desiredPlatform !== null &&
    b.desiredPlatform !== null &&
    a.desiredPlatform === b.platform &&
    b.desiredPlatform === a.platform
  );
}

export function normalizeOfferPair(
  a: string,
  b: string,
): { offerAId: string; offerBId: string } {
  return a.localeCompare(b) <= 0
    ? { offerAId: a, offerBId: b }
    : { offerAId: b, offerBId: a };
}

export function canManageOffer(userId: string, ownerId: string): boolean {
  return userId === ownerId;
}
