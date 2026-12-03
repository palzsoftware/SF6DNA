/**
 * Single source of truth for where ads may appear. Nothing is mounted until a page renders <AdZone page=".." slot=".." />.
 * Limits follow the Ver.1.0 spec (PC / mobile max per page). 0 = never show ads on that page type.
 */
export type AdPage =
  | "home" | "character" | "frames" | "combos" | "analysis-tools" | "players" | "videos"
  | "diagnosis-result" | "diagnosis-run" | "training-run" | "auth" | "my-page";

export const AD_LIMITS: Record<AdPage, { pc: number; mobile: number }> = {
  home: { pc: 2, mobile: 1 },
  character: { pc: 3, mobile: 2 },
  frames: { pc: 3, mobile: 2 },
  combos: { pc: 3, mobile: 2 },
  "analysis-tools": { pc: 1, mobile: 1 },
  players: { pc: 2, mobile: 1 },
  videos: { pc: 2, mobile: 1 },
  "diagnosis-result": { pc: 1, mobile: 1 },
  "diagnosis-run": { pc: 0, mobile: 0 },
  "training-run": { pc: 0, mobile: 0 },
  auth: { pc: 0, mobile: 0 },
  "my-page": { pc: 0, mobile: 0 },
};

/** Named slots: which devices show it. A page may only use as many slots per device as AD_LIMITS allows. */
export const AD_SLOTS: Record<AdPage, { name: string; devices: ("pc" | "mobile")[] }[]> = {
  home: [{ name: "home-mid", devices: ["pc", "mobile"] }, { name: "home-bottom", devices: ["pc"] }],
  character: [{ name: "character-mid", devices: ["pc", "mobile"] }, { name: "character-lower", devices: ["pc", "mobile"] }, { name: "character-bottom", devices: ["pc"] }],
  frames: [{ name: "frames-mid", devices: ["pc", "mobile"] }, { name: "frames-lower", devices: ["pc", "mobile"] }, { name: "frames-bottom", devices: ["pc"] }],
  combos: [{ name: "combos-mid", devices: ["pc", "mobile"] }, { name: "combos-lower", devices: ["pc", "mobile"] }, { name: "combos-bottom", devices: ["pc"] }],
  "analysis-tools": [{ name: "tools-bottom", devices: ["pc", "mobile"] }],
  players: [{ name: "players-mid", devices: ["pc", "mobile"] }, { name: "players-bottom", devices: ["pc"] }],
  videos: [{ name: "videos-mid", devices: ["pc", "mobile"] }, { name: "videos-bottom", devices: ["pc"] }],
  "diagnosis-result": [{ name: "diagnosis-result-bottom", devices: ["pc", "mobile"] }],
  "diagnosis-run": [], "training-run": [], auth: [], "my-page": [],
};

export type AdMode = "live" | "dummy" | "off";

/** live: approved + enabled in production. dummy: Preview only, explicit opt-in, no ad network contact. off: everything else. */
export function adMode(env: Record<string, string | undefined>, liveEnabled: boolean): AdMode {
  if (liveEnabled) return "live";
  if (env.VERCEL_ENV === "preview" && env.NEXT_PUBLIC_ADS_PREVIEW_DUMMY === "1") return "dummy";
  return "off";
}

export function slotEnvName(slot: string) {
  return `NEXT_PUBLIC_ADSENSE_SLOT_${slot.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
}
