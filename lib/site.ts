import type { MetadataRoute } from "next";

/** The live site's address. Vercel sets VERCEL_PROJECT_PRODUCTION_URL (no protocol) on every deploy. */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "https://broadway-book.vercel.app";

/** Areas search engines should skip: signed-in, admin, private and share-link pages. */
export const ROBOTS_DISALLOW = [
  "/admin",
  "/api/",
  "/auth/",
  "/profile",
  "/notifications",
  "/upload",
  "/mine/",
  "/make",
  "/notes",
  "/c/",
  "/s/",
  "/offline",
  "/songs/*/edit",
];

/** Sitemap rows: the home page, then one chart page per published song. Stage pages are left out (same chart). */
export function sitemapEntries(slugs: string[], base: string = SITE_URL): MetadataRoute.Sitemap {
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    ...slugs.map((slug) => ({
      url: `${base}/songs/${encodeURIComponent(slug)}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
