import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { ClaudeError } from "./claude.server";

/** Parse and validate a JSON request body. Returns the data or a 400 response. */
export async function readJson<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
): Promise<{ data: z.infer<Schema> } | { response: NextResponse }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { response: NextResponse.json({ error: "Request body must be JSON." }, { status: 400 }) };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { response: NextResponse.json({ error: "Invalid request." }, { status: 400 }) };
  }
  return { data: parsed.data };
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof ClaudeError) {
    if (error.status >= 500) console.error(`[check-in] ${error.code}`, error.cause ?? "");
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  }
  console.error("[check-in] unexpected error", error);
  return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
}
