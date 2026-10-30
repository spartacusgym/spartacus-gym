import type { MetadataRoute } from "next";
import { siteUrl } from "@/shared/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/panel", "/ingresar", "/ingreso"] },
    sitemap: new URL("/sitemap.xml", siteUrl()).toString(),
  };
}
