/**
 * Ads are OFF unless every condition holds. Default state in every environment = disabled.
 *  - NEXT_PUBLIC_ADS_ENABLED === "1"  (explicit switch, set only after AdSense approval)
 *  - NEXT_PUBLIC_ADSENSE_CLIENT is a publisher id like ca-pub-1234567890123456
 *  - VERCEL_ENV !== "preview" and !== "development" style environments are never allowed (production or non-Vercel prod build only)
 */
const CLIENT_RE = /^ca-pub-\d{10,20}$/;
const SLOT_RE = /^\d{6,20}$/;

export type AdsEnv = Record<string, string | undefined>;

export function adsClientId(env: AdsEnv = process.env): string | null {
  const id = env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();
  return id && CLIENT_RE.test(id) ? id : null;
}

export function isAdsEnabled(env: AdsEnv = process.env): boolean {
  if (env.NEXT_PUBLIC_ADS_ENABLED?.trim() !== "1") return false;
  if (!adsClientId(env)) return false;
  if (env.VERCEL_ENV && env.VERCEL_ENV !== "production") return false;
  return env.NODE_ENV === "production";
}

export function isValidAdSlotId(id: string | undefined): id is string {
  return typeof id === "string" && SLOT_RE.test(id);
}

/** ads.txt line for Google AdSense (publisher id without the ca- prefix). */
export function adsTxtBody(env: AdsEnv = process.env): string | null {
  const id = adsClientId(env);
  if (!id || env.NEXT_PUBLIC_ADS_ENABLED?.trim() !== "1") return null;
  return `google.com, ${id.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n`;
}
