import { describe, expect, it } from "vitest";
import { isAllowedRequestOrigin } from "./origin";

const host = "moodtape-puce.vercel.app";

describe("isAllowedRequestOrigin", () => {
  it("allows reads from anywhere", () => {
    expect(isAllowedRequestOrigin({ method: "GET", origin: "https://evil.example", fetchSite: "cross-site", host })).toBe(true);
  });

  it("allows Moodtape's own pages to post", () => {
    expect(isAllowedRequestOrigin({ method: "POST", origin: `https://${host}`, fetchSite: "same-origin", host })).toBe(true);
    expect(
      isAllowedRequestOrigin({ method: "POST", origin: "http://127.0.0.1:3000", fetchSite: "same-origin", host: "127.0.0.1:3000" }),
    ).toBe(true);
  });

  it("blocks other sites from posting", () => {
    expect(isAllowedRequestOrigin({ method: "POST", origin: "https://evil.example", fetchSite: "cross-site", host })).toBe(false);
    expect(isAllowedRequestOrigin({ method: "DELETE", origin: `https://${host}.evil.example`, fetchSite: null, host })).toBe(false);
    expect(isAllowedRequestOrigin({ method: "POST", origin: "null", fetchSite: null, host })).toBe(false);
    expect(isAllowedRequestOrigin({ method: "POST", origin: "not a url", fetchSite: null, host })).toBe(false);
  });

  it("falls back to Sec-Fetch-Site when there's no Origin", () => {
    expect(isAllowedRequestOrigin({ method: "POST", origin: null, fetchSite: "cross-site", host })).toBe(false);
    expect(isAllowedRequestOrigin({ method: "POST", origin: null, fetchSite: "same-site", host })).toBe(false);
    expect(isAllowedRequestOrigin({ method: "POST", origin: null, fetchSite: "same-origin", host })).toBe(true);
  });

  it("allows non-browser clients, which carry no visitor's cookies", () => {
    expect(isAllowedRequestOrigin({ method: "POST", origin: null, fetchSite: null, host })).toBe(true);
  });
});
