import Link from "next/link";
import type { PlayerCharacter } from "@/types/player";
import styles from "@/app/players/players.module.css";

const groups = [
  { title: "メイン", roles: ["main"] },
  { title: "サブ", roles: ["secondary", "sub"] },
  { title: "SFL登録（開幕前・現在のメインとは別）", roles: ["sfl_registered"] },
  { title: "過去の使用", roles: ["historical", "former"] },
  { title: "大会での使用", roles: ["tournament"] },
] as const;

export function PlayerCharacterGroups({ characters }: { characters: PlayerCharacter[] }) {
  const knownRoles = new Set<string>(groups.flatMap(group => [...group.roles]));
  const sections = [...groups.map(group => ({ title: group.title, rows: characters.filter(row => (group.roles as readonly string[]).includes(row.role)) })),
    { title: "そのほかの使用キャラクター", rows: characters.filter(row => !knownRoles.has(row.role)) }].filter(section => section.rows.length);
  return <>
    {sections.length ? null : <p className={styles.filterNote}>使用キャラクターは確認中です。</p>}
    {sections.map(section => <div className={styles.characterGroup} key={section.title}>
      <h3>{section.title}</h3>
      <div className={styles.characterLinks}>{section.rows.map((row, index) =>
        <Link href={`/characters/${encodeURIComponent(row.characterSlug)}`} key={`${row.characterId}:${row.role}:${index}`}>{row.characterName}</Link>)}</div>
    </div>)}
  </>;
}
