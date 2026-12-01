"use client";

import type { EmailOtpType } from "@supabase/supabase-js";
import { parseSignInLink, signInErrorMessage, type SignInLink } from "../auth-link";
import { browserSupabase } from "./browser";
import { supabaseConfig } from "./config";

/** Sites a sign-in link may come from: the Supabase project and this app. */
export function allowedLinkHosts(): string[] {
  const hosts = [window.location.host];
  const config = supabaseConfig();
  if (config) hosts.push(new URL(config.url).host);
  return hosts;
}

export function readSignInLink(text: string): SignInLink | null {
  return parseSignInLink(text, allowedLinkHosts());
}

/**
 * Finish signing in from a sign-in link, in this browser (or installed app).
 * Throws an Error with a friendly message if it can't.
 */
export async function completeSignIn(link: SignInLink): Promise<void> {
  const supabase = browserSupabase();
  if (!supabase) throw new Error("Sign-in isn't set up yet.");

  switch (link.kind) {
    case "error":
      throw new Error(signInErrorMessage(link.code));

    case "tokens": {
      const { error } = await supabase.auth.setSession({
        access_token: link.accessToken,
        refresh_token: link.refreshToken,
      });
      if (error) throw new Error(signInErrorMessage("link"));
      return;
    }

    case "token_hash": {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: link.tokenHash,
        type: link.type as EmailOtpType,
      });
      if (error) throw new Error(signInErrorMessage(/expired|invalid/i.test(error.message) ? "otp_expired" : "link"));
      return;
    }

    case "code": {
      const { error } = await supabase.auth.exchangeCodeForSession(link.code);
      if (error) {
        throw new Error(
          "That older sign-in link only works in the browser that asked for it. Request a new link below; new links work anywhere.",
        );
      }
      return;
    }
  }
}
