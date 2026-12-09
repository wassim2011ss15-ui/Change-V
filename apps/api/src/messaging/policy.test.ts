import { describe, expect, it } from "vitest";
import { canAccessConversation, canSendMessage } from "./policy.js";

describe("conversation access policy", () => {
  it("allows either participant to read a conversation", () => {
    expect(canAccessConversation("a", "a", "b")).toBe(true);
    expect(canAccessConversation("b", "a", "b")).toBe(true);
  });

  it("rejects users outside the conversation", () => {
    expect(canAccessConversation("c", "a", "b")).toBe(false);
  });

  it("allows messages only from participants while open", () => {
    expect(canSendMessage("a", "a", "b", "OPEN")).toBe(true);
    expect(canSendMessage("c", "a", "b", "OPEN")).toBe(false);
  });

  it("rejects messages after a conversation is closed", () => {
    expect(canSendMessage("a", "a", "b", "CLOSED")).toBe(false);
  });
});
