import type { PlayerSummary } from "@/types/player";

export type PlayerPublicationBasis = "LEGACY_PRODUCTION_PUBLIC" | "INDIVIDUAL_APPROVAL";
export type PlayerPublicationRow = {
  environment: "production" | "development";
  playerId: string;
  playerSlug: string;
  basis: PlayerPublicationBasis;
  evidence: string;
};

const DEVELOPMENT_MIRROR_EVIDENCE = "SFL2026_48_PLAYER_AUDIT_20261115: Development UUID+slug equals the Production legacy row";
const LEGACY_EVIDENCE = "docs/release-20260930-publication/PLAYER_PUBLICATION_AUDIT.json (2026-09-30 published, sha256 73d8c321)";

/**
 * Plan A: players already public in Production stay public. The list is an
 * exact UUID+slug snapshot; it never grants visibility by slug or name alone.
 */
export const LEGACY_PRODUCTION_PUBLIC_PLAYERS: readonly PlayerPublicationRow[] = [
  { environment: "production", playerId: "830621f4-38aa-49e3-a320-31621e983fb5", playerSlug: "blaz", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "caeb6733-08e8-43e1-85dd-b275a2f38571", playerSlug: "caba", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "15778fa3-31cb-4567-851f-5d443cd2e0ac", playerSlug: "chris-wong", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "e3cb3bf2-9ec9-4b40-a89a-e33361211cf4", playerSlug: "craime", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "e5afe19f-e311-4e6f-ab33-781e0263efdf", playerSlug: "crossoverrd", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "0a8aacc8-3feb-42c4-88e5-3dd5d3a9efe6", playerSlug: "dogura", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "d3277581-4bd8-41a2-8f95-9eac22b10c53", playerSlug: "endingwalker", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "df248618-ed06-4979-ba86-be2a0b1b3bc6", playerSlug: "enzo-yasmine", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "210a2651-87f7-436f-ae88-fdee5df4868a", playerSlug: "go1", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "d2159f7c-5076-46b8-9b6d-b4bef558f91a", playerSlug: "grustle-grindset", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "670431a1-addb-4c8e-9828-a45652ff976b", playerSlug: "higuchi", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "84c0c16a-4ccc-4928-b284-2e6e22143adc", playerSlug: "hinao", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "766d1c0b-e823-4d1b-8c18-7f34368e34b8", playerSlug: "inaba", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "524ee9aa-4ca0-4b7b-aecb-6aad8d8d4bfe", playerSlug: "jaeger", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "4a081ccd-1f5a-4293-aead-31deb9fadd22", playerSlug: "john-takeuchi", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "626062e4-4300-43ee-a20d-10d4c7672364", playerSlug: "kilzyou", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "2c6c27df-f35f-4b40-b32a-47ff0e36842f", playerSlug: "lexx", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "7d9f9d3d-2206-4ef9-9347-c4bcfcc04a9f", playerSlug: "linknova", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "ce9b7b2f-4b01-406f-be32-e940e59abf5e", playerSlug: "lsecto", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "72f18e74-1239-4d81-9603-3a5e7470a5d8", playerSlug: "lugabo", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "99addbae-9429-4128-9242-b8f2b89365c2", playerSlug: "micky", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "ea83d7db-da1a-4fee-b564-140f607d4950", playerSlug: "mister-crimson", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "e4424bda-9897-4d10-a316-a91a76333e00", playerSlug: "mysticsmash", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "8ac01b6d-0a18-4da4-a154-4d8274957a6c", playerSlug: "naruo", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "f219456a-9a27-4fae-a874-f52b12c9160d", playerSlug: "nemo", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "dca72b60-2ab0-4685-a87e-1b68bbdd17ba", playerSlug: "noahtheprodigy", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "86378b1d-e655-4c6f-808e-0cd8099a5403", playerSlug: "nychrisg", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "7c8377fa-29eb-4015-bf1d-f76a03569725", playerSlug: "psycho", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "97789718-3277-40a1-b3a9-d7955f35f198", playerSlug: "raihan-yasmine", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "66f1e8db-358c-4cd6-9e00-005162fec7eb", playerSlug: "ryusei", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "082e5e11-4622-4df7-9123-969e2812584a", playerSlug: "sako", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "c3690c71-080e-4f90-a9de-0f1b35dc2b21", playerSlug: "shadyimpostor", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "b6c02dab-cd27-4dbd-b184-fda9e79d7d7c", playerSlug: "shine", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "264c841d-6962-449c-9c50-cacf88f91cc0", playerSlug: "shuto", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "2e98c322-7880-4aec-be51-d2bffc7d3836", playerSlug: "tachikawa", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "e6d36527-9b82-4b4d-b4c3-9b3a1a602c4d", playerSlug: "takepi", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "952f2765-bafc-47d0-8be6-af76179a8bfa", playerSlug: "tantanmen", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "24f7c815-946f-49f0-aede-7b8f42fdfebb", playerSlug: "tokido", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "3232647e-9641-41aa-b869-34e25e247d0f", playerSlug: "watyawacha", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "889c6628-2d4e-4379-87bc-c5545cbc6f49", playerSlug: "wawa", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
  { environment: "production", playerId: "f7a3ae8e-8692-467b-9ca3-8d31597774d3", playerSlug: "yamaguchi", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: LEGACY_EVIDENCE },
];

/**
 * Development mirrors of legacy rows, only where the Development UUID+slug was
 * verified to equal Production. Other legacy players stay hidden in Development.
 */
export const LEGACY_DEVELOPMENT_MIRROR_PLAYERS: readonly PlayerPublicationRow[] = [
  { environment: "development", playerId: "0a8aacc8-3feb-42c4-88e5-3dd5d3a9efe6", playerSlug: "dogura", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: DEVELOPMENT_MIRROR_EVIDENCE },
  { environment: "development", playerId: "670431a1-addb-4c8e-9828-a45652ff976b", playerSlug: "higuchi", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: DEVELOPMENT_MIRROR_EVIDENCE },
  { environment: "development", playerId: "84c0c16a-4ccc-4928-b284-2e6e22143adc", playerSlug: "hinao", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: DEVELOPMENT_MIRROR_EVIDENCE },
  { environment: "development", playerId: "4a081ccd-1f5a-4293-aead-31deb9fadd22", playerSlug: "john-takeuchi", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: DEVELOPMENT_MIRROR_EVIDENCE },
  { environment: "development", playerId: "082e5e11-4622-4df7-9123-969e2812584a", playerSlug: "sako", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: DEVELOPMENT_MIRROR_EVIDENCE },
  { environment: "development", playerId: "264c841d-6962-449c-9c50-cacf88f91cc0", playerSlug: "shuto", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: DEVELOPMENT_MIRROR_EVIDENCE },
  { environment: "development", playerId: "e6d36527-9b82-4b4d-b4c3-9b3a1a602c4d", playerSlug: "takepi", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: DEVELOPMENT_MIRROR_EVIDENCE },
  { environment: "development", playerId: "24f7c815-946f-49f0-aede-7b8f42fdfebb", playerSlug: "tokido", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: DEVELOPMENT_MIRROR_EVIDENCE },
  { environment: "development", playerId: "f7a3ae8e-8692-467b-9ca3-8d31597774d3", playerSlug: "yamaguchi", basis: "LEGACY_PRODUCTION_PUBLIC", evidence: DEVELOPMENT_MIRROR_EVIDENCE },
];

/**
 * New SFL2026 / major-tournament Top8 players. Add one row per environment only
 * after an individual publication approval with its reference in `evidence`.
 */
export const INDIVIDUALLY_APPROVED_PLAYERS: readonly PlayerPublicationRow[] = [];

/**
 * SFL2026 players (Development only), individually approved by the owner in the V171/V172 bulk approval of 2026-12-07
 * (Development DB update + Development gate rows + Push to cand/v63-release-preview). Production UUIDs differ for 24 of 48 players:
 * never copy these rows to Production. Ledger: MASTER/SF6DNA_MASTER_LEDGER.md V172, ID map: MASTER/PLAYER48_ID_GATE_MAP_20261207.csv.
 */
const SFL2026_DEV_APPROVAL = "Owner bulk approval 2026-12-07 (V171 request; Development DB update + gate rows); ID map MASTER/PLAYER48_ID_GATE_MAP_20261207.csv";
export const SFL2026_DEVELOPMENT_APPROVED_PLAYERS: readonly PlayerPublicationRow[] = [
  { environment: "development", playerId: "0b1001f0-8f5b-413c-b466-455273239867", playerSlug: "2bassa", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "0f15ca45-13d9-48c4-aec1-48f53b9ebec0", playerSlug: "acqua", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "ebbdd60b-d733-486f-b6e2-e61d35f19f17", playerSlug: "adelie", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "dca58064-9f76-4fee-982d-f624698db658", playerSlug: "akira-cammy", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "78d2c3bf-8074-4098-b152-607229b7aaac", playerSlug: "bonchan", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "8ee95472-918e-4e26-973f-229d013428bc", playerSlug: "cosa", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "beb71f4d-8a13-4a75-8a76-d4b3dd869e87", playerSlug: "daigo", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "7a90ef97-9573-40e9-b2ad-10dbfcfc62af", playerSlug: "fujimura", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "6c068ce4-7bb9-4c2e-ad2c-37159e9f7623", playerSlug: "fuudo", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "747b1ec4-1a50-4248-ab49-961ed880e003", playerSlug: "gachikun", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "013ddba8-c557-4162-8f9f-636ae67568ff", playerSlug: "hibiki", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "002a208f-3804-4a01-908a-72d713390998", playerSlug: "hikaru-aki", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "942d66dd-0840-433d-be18-81f867799116", playerSlug: "itabashi-zangief", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "53b40fa8-2fe7-4f68-8e81-6f60c61850f4", playerSlug: "johnny", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "fe1a20d8-4341-408b-b02a-1308c1cafe6f", playerSlug: "jr", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "cba12da5-5ffe-41c6-8b06-d159f7366c64", playerSlug: "kawano", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "b8123b68-73ab-47cd-8e96-66a19b742430", playerSlug: "kazunoko", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "8b2973ca-8f44-405e-b283-f18ebe8eb2af", playerSlug: "keib", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "9f875c6c-f62a-40fb-a377-704c96bf4e0c", playerSlug: "kincho-terry", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "1417f9b3-60a4-4837-919f-d0f9fc2e5415", playerSlug: "kobayan", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "a7c857d1-688b-420d-bfa2-5182d3b7d007", playerSlug: "machabo", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "ae0979da-221d-4103-a359-ab77e07e425c", playerSlug: "mago", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "b2aa9518-06eb-45d1-bf37-e39147173072", playerSlug: "menard", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "e55d5abe-c01b-4f34-b4a6-6a68875b10f9", playerSlug: "mizuha", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "d04a2537-3071-4ee5-944b-6241d8422b8a", playerSlug: "mocchi", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "383d3822-4380-4a7e-abb0-dd2e1107e970", playerSlug: "moke", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "4398b674-1d5d-4725-a322-ecf5a61fef29", playerSlug: "momochi", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "50e69eec-324e-4a14-ab05-d4a17153d499", playerSlug: "nauman", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "94514ef4-6035-4d16-8b7d-5b0b0e800efa", playerSlug: "otani", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "aad1fb9f-1890-4822-8959-32937215f949", playerSlug: "pugera", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "35f872d6-5217-4ac5-8f5f-6cacfbd08671", playerSlug: "raoyamu", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "b3f67376-cb75-4b44-8b2d-ef50058a1b98", playerSlug: "ryukichi", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "98d27414-aaae-4367-95a6-54bb1897d0cb", playerSlug: "sahara-ed", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "a9168dfc-4134-46fc-b133-5ba6c8c229c8", playerSlug: "seiya", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "b179dd80-e897-40a9-855f-5af4f3ac97ee", playerSlug: "takagi", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "b8639b00-f40b-4273-afea-7a6afe797cc3", playerSlug: "torimeshi", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "b873fd7a-8989-4012-af27-5048b973f880", playerSlug: "wabiichi", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "7764028a-a2a1-4521-9d71-f767cb23522d", playerSlug: "yanai", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
  { environment: "development", playerId: "42057adf-9dc1-422d-b991-867f140009f3", playerSlug: "yas", basis: "INDIVIDUAL_APPROVAL", evidence: SFL2026_DEV_APPROVAL },
];

/**
 * A-class (13) players, Development only: owner approval of 2026-12-07 ("A区分13名の一括反映", V175). Only the display name, reference characters
 * and approved related videos are public; team/region/bio/SNS/real name/image are held (NULL in the DB). Production already has its own LEGACY rows.
 * Ledger V176; ID map: MASTER/PLAYER54_CLASSIFICATION_20261207.csv; SQL: MASTER/PLAYER13A_DEV_BULK_CHANGE_CANDIDATE_20261207.sql.
 */
const A13_DEV_APPROVAL = "Owner bulk approval 2026-12-07 (V175, A-class 13 players); ID map MASTER/PLAYER54_CLASSIFICATION_20261207.csv";
export const A13_DEVELOPMENT_APPROVED_PLAYERS: readonly PlayerPublicationRow[] = [
  { environment: "development", playerId: "830621f4-38aa-49e3-a320-31621e983fb5", playerSlug: "blaz", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "15778fa3-31cb-4567-851f-5d443cd2e0ac", playerSlug: "chris-wong", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "e3cb3bf2-9ec9-4b40-a89a-e33361211cf4", playerSlug: "craime", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "e5afe19f-e311-4e6f-ab33-781e0263efdf", playerSlug: "crossoverrd", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "d3277581-4bd8-41a2-8f95-9eac22b10c53", playerSlug: "endingwalker", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "210a2651-87f7-436f-ae88-fdee5df4868a", playerSlug: "go1", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "626062e4-4300-43ee-a20d-10d4c7672364", playerSlug: "kilzyou", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "2c6c27df-f35f-4b40-b32a-47ff0e36842f", playerSlug: "lexx", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "99addbae-9429-4128-9242-b8f2b89365c2", playerSlug: "micky", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "f219456a-9a27-4fae-a874-f52b12c9160d", playerSlug: "nemo", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "dca72b60-2ab0-4685-a87e-1b68bbdd17ba", playerSlug: "noahtheprodigy", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "fa32345b-a9a5-4113-b584-49009f54639d", playerSlug: "ryusei", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
  { environment: "development", playerId: "952f2765-bafc-47d0-8be6-af76179a8bfa", playerSlug: "tantanmen", basis: "INDIVIDUAL_APPROVAL", evidence: A13_DEV_APPROVAL },
];

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROJECT_ENVIRONMENTS: Readonly<Record<string, PlayerPublicationRow["environment"]>> = {
  wnuxaxbrpudyypzdbdho: "production",
  vvsknbmlfvvnrmgtyhbf: "development",
};

/** Exact https://<known-ref>.supabase.co only; anything else is unknown and shows no player. */
export function playerPublicationEnvironment(supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): PlayerPublicationRow["environment"] | null {
  if (!supabaseUrl) return null;
  try {
    const url = new URL(supabaseUrl);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
    const match = /^([a-z0-9]{20})\.supabase\.co$/.exec(url.hostname);
    return match ? PROJECT_ENVIRONMENTS[match[1]] ?? null : null;
  } catch { return null; }
}

const ALL_ROWS: readonly PlayerPublicationRow[] = [
  ...LEGACY_PRODUCTION_PUBLIC_PLAYERS, ...LEGACY_DEVELOPMENT_MIRROR_PLAYERS, ...INDIVIDUALLY_APPROVED_PLAYERS, ...SFL2026_DEVELOPMENT_APPROVED_PLAYERS, ...A13_DEVELOPMENT_APPROVED_PLAYERS,
];

/** Rows of one environment only; approvals never cross environments. */
export function publicPlayerIdentityKeys(
  environment: PlayerPublicationRow["environment"] | null = playerPublicationEnvironment(),
  rows: readonly PlayerPublicationRow[] = ALL_ROWS,
): ReadonlySet<string> {
  if (!environment) return new Set();
  return new Set(rows.filter(row => row.environment === environment && uuid.test(row.playerId) && row.playerSlug.trim() && row.evidence.trim())
    .map(row => `${row.playerId}:${row.playerSlug}`));
}

/** Exact UUID+slug match only. DB status=published is still required by the caller's query. */
export function isPublicPlayerIdentity(id: unknown, slug: unknown, keys: ReadonlySet<string> = publicPlayerIdentityKeys()): boolean {
  return typeof id === "string" && typeof slug === "string" && keys.has(`${id}:${slug}`);
}

/** Input must already be limited to status=published rows. */
export function gatePublicPlayers<T extends Pick<PlayerSummary, "id" | "slug">>(publishedItems: readonly T[], keys: ReadonlySet<string> = publicPlayerIdentityKeys()): T[] {
  return publishedItems.filter(item => item != null && isPublicPlayerIdentity(item.id, item.slug, keys));
}

export function gatePublicPlayer<T extends Pick<PlayerSummary, "id" | "slug">>(publishedPlayer: T | null, keys: ReadonlySet<string> = publicPlayerIdentityKeys()): T | null {
  return publishedPlayer && isPublicPlayerIdentity(publishedPlayer.id, publishedPlayer.slug, keys) ? publishedPlayer : null;
}
