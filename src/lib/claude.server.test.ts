import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

// A stand-in for the Anthropic SDK: each call to parse() returns the next queued reply.
const replies: unknown[] = [];
const parse = vi.fn(async () => {
  const next = replies.shift();
  if (next instanceof Error) throw next;
  return next;
});

vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {}
  class Anthropic {
    static AuthenticationError = class extends APIError {};
    static PermissionDeniedError = class extends APIError {};
    static RateLimitError = class extends APIError {};
    beta = { messages: { parse } };
  }
  return { default: Anthropic };
});
vi.mock("@anthropic-ai/sdk/helpers/beta/zod", () => ({ betaZodOutputFormat: () => ({}) }));

const { generateStructured, ClaudeError } = await import("./claude.server");

const schema = z.object({ n: z.number() });
const ok = (n: number) => ({ stop_reason: "end_turn", parsed_output: { n } });
const args = { schema, system: "s", prompt: "p" };

describe("generateStructured", () => {
  beforeEach(() => {
    replies.length = 0;
    parse.mockClear();
    process.env.ANTHROPIC_API_KEY = "test-key";
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("returns a usable reply straight away", async () => {
    replies.push(ok(1));
    await expect(generateStructured(args)).resolves.toEqual({ n: 1 });
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it("asks again once when a reply is cut off or unparseable", async () => {
    replies.push({ stop_reason: "max_tokens", parsed_output: null }, ok(2));
    await expect(generateStructured(args)).resolves.toEqual({ n: 2 });
    expect(parse).toHaveBeenCalledTimes(2);
  });

  it("asks again when `accept` rejects the reply, and returns the accepted result", async () => {
    replies.push(ok(1), ok(10));
    const result = await generateStructured({ ...args, accept: (o) => (o.n >= 5 ? `big ${o.n}` : null) });
    expect(result).toBe("big 10");
    expect(parse).toHaveBeenCalledTimes(2);
  });

  it("gives up after two unusable replies", async () => {
    replies.push(ok(1), ok(1));
    await expect(generateStructured({ ...args, accept: () => null })).rejects.toMatchObject({ code: "bad_output" });
    expect(parse).toHaveBeenCalledTimes(2);
  });

  it("doesn't retry refusals or other errors", async () => {
    replies.push({ stop_reason: "refusal", parsed_output: null });
    await expect(generateStructured(args)).rejects.toMatchObject({ code: "refused" });
    expect(parse).toHaveBeenCalledTimes(1);

    replies.push(new Error("network down"));
    await expect(generateStructured(args)).rejects.toBeInstanceOf(ClaudeError);
    expect(parse).toHaveBeenCalledTimes(2);
  });

  it("refuses to run without an API key", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    await expect(generateStructured(args)).rejects.toMatchObject({ code: "missing_key" });
    expect(parse).not.toHaveBeenCalled();
  });
});
