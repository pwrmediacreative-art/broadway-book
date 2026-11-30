import type { MetadataRoute } from "next";
import { listSongIndex } from "@/lib/supabase/server";
import { sitemapEntries } from "@/lib/site";

/** /sitemap.xml: every published chart, so search engines can find each song page. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rows = await listSongIndex();
  return sitemapEntries(rows.map((r) => r.slug));
}
