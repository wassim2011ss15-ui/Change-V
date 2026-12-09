import { describe, expect, it } from "vitest";
import {
  canDecidePendingRequest,
  canSendFriendRequest,
  canSendPrivateProposal,
  orderedUserPair,
} from "./policy.js";

describe("social access policy", () => {
  it("normalizes a user pair independent of input order", () => {
    expect(orderedUserPair("b", "a")).toEqual(["a", "b"]);
    expect(orderedUserPair("a", "b")).toEqual(["a", "b"]);
  });

  it("prevents sending a friend request to yourself", () => {
    expect(canSendFriendRequest("user-a", "user-a")).toBe(false);
    expect(canSendFriendRequest("user-a", "user-b")).toBe(true);
  });

  it("allows only the recipient to decide a pending request", () => {
    expect(canDecidePendingRequest("recipient", "recipient", "PENDING")).toBe(true);
    expect(canDecidePendingRequest("sender", "recipient", "PENDING")).toBe(false);
    expect(canDecidePendingRequest("recipient", "recipient", "ACCEPTED")).toBe(false);
  });

  it("restricts private proposals to accepted friends", () => {
    expect(canSendPrivateProposal("a", "b", true)).toBe(true);
    expect(canSendPrivateProposal("a", "b", false)).toBe(false);
    expect(canSendPrivateProposal("a", "a", true)).toBe(false);
  });
});
