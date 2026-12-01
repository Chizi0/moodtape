import { describe, expect, it } from "vitest";
import { parseSignInLink, signInErrorMessage } from "./auth-link";

const HOSTS = ["abcdefghijklmnopqrst.supabase.co", "moodtape-puce.vercel.app", "127.0.0.1:3000"];

describe("parseSignInLink", () => {
  it("reads the link from the email", () => {
    const link =
      "https://abcdefghijklmnopqrst.supabase.co/auth/v1/verify?token=abc123hash&type=magiclink&redirect_to=https://moodtape-puce.vercel.app/auth/callback";
    expect(parseSignInLink(link, HOSTS)).toEqual({ kind: "token_hash", tokenHash: "abc123hash", type: "magiclink" });
  });

  it("reads a first-time sign-up link", () => {
    const link = "https://abcdefghijklmnopqrst.supabase.co/auth/v1/verify?token=xyz&type=signup&redirect_to=x";
    expect(parseSignInLink(link, HOSTS)).toMatchObject({ kind: "token_hash", type: "signup" });
  });

  it("reads the page Supabase sends you to, with the session in the fragment", () => {
    const link = "https://moodtape-puce.vercel.app/auth/callback?next=%2Fjournal#access_token=AT&expires_in=3600&refresh_token=RT&token_type=bearer&type=magiclink";
    expect(parseSignInLink(link, HOSTS)).toEqual({ kind: "tokens", accessToken: "AT", refreshToken: "RT" });
  });

  it("reads token-hash and code callbacks", () => {
    expect(parseSignInLink("http://127.0.0.1:3000/auth/callback?token_hash=h&type=email", HOSTS)).toEqual({
      kind: "token_hash",
      tokenHash: "h",
      type: "email",
    });
    expect(parseSignInLink("http://127.0.0.1:3000/auth/callback?code=c&next=/journal", HOSTS)).toEqual({ kind: "code", code: "c" });
  });

  it("reports Supabase errors such as an expired link", () => {
    const link = "https://moodtape-puce.vercel.app/auth/callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired";
    expect(parseSignInLink(link, HOSTS)).toEqual({
      kind: "error",
      code: "otp_expired",
      description: "Email link is invalid or has expired",
    });
    expect(signInErrorMessage("otp_expired")).toMatch(/expired/);
  });

  it("rejects links from other sites, other link types and non-links", () => {
    expect(parseSignInLink("https://evil.example/auth/v1/verify?token=abc&type=magiclink", HOSTS)).toBeNull();
    expect(parseSignInLink("https://abcdefghijklmnopqrst.supabase.co/auth/v1/verify?token=abc&type=recovery", HOSTS)).toBeNull();
    expect(parseSignInLink("https://abcdefghijklmnopqrst.supabase.co/other?token=abc", HOSTS)).toBeNull();
    expect(parseSignInLink("javascript:alert(1)", HOSTS)).toBeNull();
    expect(parseSignInLink("just some text", HOSTS)).toBeNull();
    expect(parseSignInLink("https://moodtape-puce.vercel.app/journal", HOSTS)).toBeNull();
  });

  it("ignores spaces around a pasted link", () => {
    expect(parseSignInLink("  http://127.0.0.1:3000/auth/callback?code=c \n", HOSTS)).toEqual({ kind: "code", code: "c" });
  });
});
