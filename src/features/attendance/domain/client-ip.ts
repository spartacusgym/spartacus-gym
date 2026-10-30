/**
 * Best guess of the visitor's address behind a proxy: the first entry of x-forwarded-for, then x-real-ip.
 * Only used to rate-limit the public check-in screen, so a wrong guess just means a shared bucket.
 */
export function clientIp(headers: { get(name: string): string | null }): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "local";
}
