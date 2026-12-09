const PLAYER_TYPE_LABELS: Record<string, string> = {
  pro: "プロ",
  competitive: "競技プレイヤー",
  non_pro_top: "非プロ強豪",
  legend: "Legend上位",
  specialist: "キャラ職人",
  streamer: "ストリーマー",
  vtuber: "VTuber",
  creator: "攻略投稿者",
  coach: "コーチ",
  other: "プレイヤー",
};

const PLAYER_ROLE_LABELS: Record<string, string> = {
  main: "メイン",
  secondary: "サブ",
  sub: "サブ",
  historical: "過去の使用",
  former: "過去の使用",
  tournament: "大会での使用",
  sfl_registered: "SFL登録（開幕前）",
  reference: "参考プレイヤー",
};

export function playerTypeLabel(value: string | null) {
  if (!value) return "プレイヤー";
  return PLAYER_TYPE_LABELS[value] ?? "プレイヤー";
}

export function playerRoleLabel(value: string | null) {
  if (!value) return "使用キャラクター";
  return PLAYER_ROLE_LABELS[value] ?? "使用キャラクター";
}

type CharacterRoleLike = { characterSlug: string; characterName: string; role: string | null };

/** Same character listed under several roles (e.g. main + historical) is shown once. */
export function uniqueCharacterNames(characters: CharacterRoleLike[]) {
  return Array.from(new Map(characters.map((item) => [item.characterSlug, item.characterName])).values());
}

/** Distinct characters (first name seen per slug) with the slug, so a page can link to the character dictionary. */
export function uniqueCharacters(characters: CharacterRoleLike[]) {
  return Array.from(new Map(characters.map((item) => [item.characterSlug, { slug: item.characterSlug, name: item.characterName }])).values());
}

/** One label per character; roles of the same character are merged: "ガイル（メイン・過去の使用）". */
export function characterRoleLabels(characters: CharacterRoleLike[]) {
  const byCharacter = new Map<string, { name: string; roles: string[] }>();
  for (const item of characters) {
    const entry = byCharacter.get(item.characterSlug) ?? { name: item.characterName, roles: [] };
    const role = playerRoleLabel(item.role);
    if (!entry.roles.includes(role)) entry.roles.push(role);
    byCharacter.set(item.characterSlug, entry);
  }
  return Array.from(byCharacter.values(), (entry) => `${entry.name}（${entry.roles.join("・")}）`);
}
