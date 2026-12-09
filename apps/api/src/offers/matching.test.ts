import { describe, expect, it } from "vitest";
import {
  areOffersCompatible,
  canManageOffer,
  normalizeOfferPair,
} from "./matching.js";

const offer = (
  overrides: Partial<{
    id: string;
    ownerId: string;
    platform:
      | "EFOOTBALL"
      | "FREE_FIRE"
      | "INSTAGRAM"
      | "TIKTOK"
      | "FACEBOOK";
    desiredPlatform:
      | "EFOOTBALL"
      | "FREE_FIRE"
      | "INSTAGRAM"
      | "TIKTOK"
      | "FACEBOOK"
      | null;
    status: "PUBLISHED" | "PAUSED" | "DRAFT" | "CLOSED" | "REMOVED";
  }> = {},
) => ({
  id: "offer-a",
  ownerId: "user-a",
  platform: "EFOOTBALL" as const,
  desiredPlatform: "FREE_FIRE" as const,
  status: "PUBLISHED" as const,
  ...overrides,
});

describe("offer matching", () => {
  it("matches only reciprocal platform requests from different owners", () => {
    expect(
      areOffersCompatible(
        offer(),
        offer({
          id: "offer-b",
          ownerId: "user-b",
          platform: "FREE_FIRE",
          desiredPlatform: "EFOOTBALL",
        }),
      ),
    ).toBe(true);
  });

  it("rejects one-way, same-owner, and unpublished offers", () => {
    expect(
      areOffersCompatible(
        offer(),
        offer({
          id: "b",
          ownerId: "b",
          platform: "FREE_FIRE",
          desiredPlatform: null,
        }),
      ),
    ).toBe(false);
    expect(
      areOffersCompatible(
        offer(),
        offer({
          id: "b",
          ownerId: "user-a",
          platform: "FREE_FIRE",
          desiredPlatform: "EFOOTBALL",
        }),
      ),
    ).toBe(false);
    expect(
      areOffersCompatible(
        offer(),
        offer({
          id: "b",
          ownerId: "b",
          platform: "FREE_FIRE",
          desiredPlatform: "EFOOTBALL",
          status: "PAUSED",
        }),
      ),
    ).toBe(false);
  });

  it("normalizes pair order to avoid duplicate reversed pairs", () => {
    expect(normalizeOfferPair("z", "a")).toEqual({
      offerAId: "a",
      offerBId: "z",
    });
  });
});

describe("offer permissions", () => {
  it("allows only the owner to manage an offer", () => {
    expect(canManageOffer("owner", "owner")).toBe(true);
    expect(canManageOffer("other", "owner")).toBe(false);
  });
});
