import type { MetadataRoute } from "next";
import { siteUrl } from "@/shared/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: base.toString(), changeFrequency: "weekly", priority: 1 },
    { url: new URL("/politica-de-datos", base).toString(), changeFrequency: "yearly", priority: 0.3 },
  ];
}
