/**
 * Explicit consent before any YouTube API Services data is fetched or sent to the browser (YouTube Developer Policies III.A.2).
 * Kept in a first-party cookie so the server can decide *before* it fetches: without the cookie, no API-derived item is rendered
 * into the HTML or the RSC payload. Separate from the ads consent (`sf6dna-ads-consent`) and from privacy-policy consent.
 */
export const YOUTUBE_CONSENT_COOKIE = "sf6dna-youtube-consent";
export const YOUTUBE_CONSENT_VALUE = "v1";
export const YOUTUBE_CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
export const youtubeConsentGranted = (cookieValue: string | undefined | null): boolean => cookieValue === YOUTUBE_CONSENT_VALUE;
