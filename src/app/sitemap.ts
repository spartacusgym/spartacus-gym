import type { MetadataRoute } from "next";
import { siteUrl } from "@/shared/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteUrl().toString(), changeFrequency: "weekly", priority: 1 }];
}
