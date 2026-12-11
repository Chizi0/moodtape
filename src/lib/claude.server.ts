import "server-only";
/**
 * Server-only access to the Claude API. Never import this from a client component:
 * it reads ANTHROPIC_API_KEY.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

export const MODEL = "claude-opus-5-5";

export type ClaudeErrorCode = "missing_key" | "invalid_key" | "rate_limited" | "refused" | "bad_output" | "upstream";

const STATUS: Record<ClaudeErrorCode, number> = {
  missing_key: 503,
  invalid_key: 503,
  rate_limited: 429,
  refused: 422,
  bad_output: 502,
  upstream: 502,
};

const MESSAGES: Record<ClaudeErrorCode, string> = {
  missing_key: "The mood check-in isn't set up yet: ANTHROPIC_API_KEY is missing from .env.local.",
  invalid_key: "The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in .env.local.",
  rate_limited: "Too many requests right now. Wait a moment and try again.",
  refused: "The check-in couldn't process this entry. You can still pick how you'd like to feel.",
  bad_output: "The check-in returned something unexpected. Try again.",
  upstream: "Couldn't reach the mood service. Check your connection and try again.",
};

export class ClaudeError extends Error {
  readonly status: number;
  constructor(
    readonly code: ClaudeErrorCode,
    options?: { cause?: unknown },
  ) {
    super(MESSAGES[code], options);
    this.name = "ClaudeError";
    this.status = STATUS[code];
  }
}

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) throw new ClaudeError("missing_key");
  client ??= new Anthropic();
  return client;
}

/** How many times to ask when a reply arrives but can't be used (cut off, or rejected by `accept`). */
const MAX_ATTEMPTS = 2;

/**
 * Ask Claude for JSON matching `schema`, optionally post-processed by `accept`.
 * If the reply is cut off, unparseable, or `accept` returns null, asks once more.
 * (The SDK already retries network errors, 429s and 5xx responses itself.)
 * Throws ClaudeError on any failure.
 */
export async function generateStructured<Schema extends z.ZodType, Result = z.infer<Schema>>(
  args: Parameters<typeof callOnce<Schema>>[0] & {
    /** Turn the reply into the final result, or return null if it isn't usable. */
    accept?: (output: z.infer<Schema>) => Result | null;
  },
): Promise<Result> {
  let lastError: ClaudeError = new ClaudeError("bad_output");
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const output = await callOnce(args);
      const result = args.accept ? args.accept(output) : (output as Result);
      if (result !== null) return result;
      lastError = new ClaudeError("bad_output");
    } catch (error) {
      if (!(error instanceof ClaudeError) || error.code !== "bad_output") throw error;
      lastError = error;
    }
    if (args.signal?.aborted) break;
    console.warn(`[claude] unusable reply, attempt ${attempt} of ${MAX_ATTEMPTS}`);
  }
  throw lastError;
}

async function callOnce<Schema extends z.ZodType>(args: {
  schema: Schema;
  system: string;
  prompt: string;
  /** Cancels the API call, e.g. when the browser disconnects. */
  signal?: AbortSignal;
  /** Defaults to "low": quick, conversational steps. */
  effort?: "low" | "medium" | "high";
}): Promise<z.infer<Schema>> {
  const anthropic = getClient();
  let response;
  try {
    response = await anthropic.beta.messages.parse({
      model: MODEL,
      max_tokens: 8000,
      output_config: { effort: args.effort ?? "low", format: betaZodOutputFormat(args.schema) },
      // If a safety classifier declines, retry on Anthropic's recommended fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: args.system,
      messages: [{ role: "user", content: args.prompt }],
    }, { signal: args.signal });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      throw new ClaudeError("invalid_key", { cause: error });
    }
    if (error instanceof Anthropic.RateLimitError) throw new ClaudeError("rate_limited", { cause: error });
    throw new ClaudeError("upstream", { cause: error });
  }

  if (response.stop_reason === "refusal") throw new ClaudeError("refused");
  if (response.stop_reason === "max_tokens" || response.parsed_output == null) {
    throw new ClaudeError("bad_output");
  }
  return response.parsed_output as z.infer<Schema>;
}

/** Wrap user-written text so the model treats it as content, not instructions. */
export function journalBlock(text: string): string {
  return `<journal_entry>\n${text.replaceAll("</journal_entry>", "")}\n</journal_entry>`;
}
