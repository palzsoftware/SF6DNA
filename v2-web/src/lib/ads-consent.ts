/** Ad consent is a per-device choice. Anything other than an explicit "granted" means no ad script is loaded. */
export const ADS_CONSENT_KEY = "sf6dna-ads-consent";
export const ADS_CONSENT_EVENT = "sf6dna-ads-consent-change";

export type AdsConsent = "granted" | "denied" | "unset";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function readAdsConsent(storage: StorageLike | null): AdsConsent {
  if (!storage) return "denied";
  try {
    const value = storage.getItem(ADS_CONSENT_KEY);
    return value === "granted" ? "granted" : value === "denied" ? "denied" : "unset";
  } catch {
    return "denied";
  }
}

/** "unset" removes the stored choice (the visitor is asked again). Returns false when the choice could not be stored. */
export function writeAdsConsent(storage: StorageLike | null, value: AdsConsent): boolean {
  if (!storage) return false;
  try {
    if (value === "unset") storage.removeItem(ADS_CONSENT_KEY);
    else storage.setItem(ADS_CONSENT_KEY, value);
    return true;
  } catch {
    return false;
  }
}
