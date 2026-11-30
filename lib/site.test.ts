import { describe, expect, it } from "vitest";
import { ROBOTS_DISALLOW, sitemapEntries } from "./site";

describe("sitemapEntries", () => {
  it("lists the home page, then one chart page per song", () => {
    const rows = sitemapEntries(["friends-in-low-places-garth-brooks", "tennessee-whiskey-george-jones"], "https://x.test");
    expect(rows.map((r) => r.url)).toEqual([
      "https://x.test/",
      "https://x.test/songs/friends-in-low-places-garth-brooks",
      "https://x.test/songs/tennessee-whiskey-george-jones",
    ]);
  });

  it("never lists stage pages", () => {
    const rows = sitemapEntries(["a-song"], "https://x.test");
    expect(rows.some((r) => r.url.endsWith("/stage"))).toBe(false);
  });
});

describe("ROBOTS_DISALLOW", () => {
  it("keeps private and admin areas out and chart pages in", () => {
    for (const p of ["/admin", "/profile", "/upload", "/mine/", "/c/", "/songs/*/edit"]) expect(ROBOTS_DISALLOW).toContain(p);
    expect(ROBOTS_DISALLOW.some((p) => p === "/songs" || p === "/songs/")).toBe(false);
  });
});
