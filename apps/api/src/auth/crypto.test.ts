import { describe, expect, it } from "vitest";
import { createOpaqueToken, hashOpaqueToken, hashPassword, verifyPassword } from "./crypto.js";

describe("authentication cryptography", () => {
  it("hashes passwords with a non-reversible Argon2id hash", async () => {
    const password = "Correct-Horse-Battery-42!";
    const passwordHash = await hashPassword(password);

    expect(passwordHash).not.toBe(password);
    expect(passwordHash.startsWith("$argon2id$")).toBe(true);
    await expect(verifyPassword(passwordHash, password)).resolves.toBe(true);
    await expect(verifyPassword(passwordHash, "not-the-password")).resolves.toBe(false);
  });

  it("creates high-entropy opaque tokens and stores only deterministic hashes", () => {
    const token = createOpaqueToken();
    expect(token).not.toBe("");
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(hashOpaqueToken(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashOpaqueToken(token)).toBe(hashOpaqueToken(token));
    expect(hashOpaqueToken(token)).not.toBe(token);
  });

  it("fails closed when a stored password hash is malformed", async () => {
    await expect(verifyPassword("not-an-argon2-hash", "anything")).resolves.toBe(false);
  });
});
