import { describe, expect, it } from "vitest";
import { seal, unseal } from "./seal.server";

const SECRET = "a".repeat(64);

describe("seal / unseal", () => {
  it("round-trips a value", () => {
    const value = { accessToken: "abc", expiresAt: 123 };
    expect(unseal(seal(value, SECRET), SECRET)).toEqual(value);
  });

  it("produces different output each time", () => {
    expect(seal({ a: 1 }, SECRET)).not.toBe(seal({ a: 1 }, SECRET));
  });

  it("rejects tampered tokens, wrong secrets and junk", () => {
    const token = seal({ a: 1 }, SECRET);
    const flipped = token.slice(0, -2) + (token.at(-2) === "A" ? "B" : "A") + token.at(-1);
    expect(unseal(flipped, SECRET)).toBeNull();
    expect(unseal(token, "b".repeat(64))).toBeNull();
    expect(unseal("not-a-token", SECRET)).toBeNull();
    expect(unseal(undefined, SECRET)).toBeNull();
  });
});
