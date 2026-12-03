import { AdSlot } from "@/components/ad-slot";
import { AD_SLOTS, adMode, slotEnvName, type AdPage } from "@/lib/ad-placements";
import { adsClientId, isAdsEnabled } from "@/lib/ads-config";

/**
 * Server component placed by pages. Off (default) = renders null: no DOM, no space, no script.
 * Preview + NEXT_PUBLIC_ADS_PREVIEW_DUMMY=1 = a labelled dummy box (fixed height, no network).
 * Live = consent-gated AdSense unit. Hidden per device via CSS classes (.ad-pc-only / .ad-mobile-only).
 */
export function AdZone({ page, slot }: { page: AdPage; slot: string }) {
  const def = AD_SLOTS[page].find((s) => s.name === slot);
  if (!def) return null;
  const mode = adMode(process.env, isAdsEnabled());
  if (mode === "off") return null;
  const cls = def.devices.length === 2 ? "ad-zone" : def.devices[0] === "pc" ? "ad-zone ad-pc-only" : "ad-zone ad-mobile-only";
  if (mode === "dummy") return <div className={cls} role="note" aria-label="広告枠（プレビューのダミー）" style={{ minHeight: 100 }}><small className="muted">広告枠（ダミー）: {slot}</small></div>;
  return <div className={cls}><AdSlot clientId={adsClientId()} slotId={process.env[slotEnvName(slot)]} /></div>;
}
