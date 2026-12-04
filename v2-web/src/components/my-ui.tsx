import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { VisualIcon } from "@/components/visual-icon";
import { isAnalysisPreviewAllowed } from "@/lib/analysis/preview-guard";
import styles from "./my-ui.module.css";

type IconKind = Parameters<typeof VisualIcon>[0]["kind"];
export const MY_STYLES = styles;

/**
 * Common entrance for the "my" screens. /me/* pages are Preview-only, so their links are shown only where they exist
 * (never an unconditional link to a page that is closed in Production).
 */
export function MyNav({ current, showMe = isAnalysisPreviewAllowed() }: { current: string; showMe?: boolean }) {
  const items: { href: string; label: string; icon: IconKind; me?: boolean }[] = [
    { href: "/me/dashboard", label: "ダッシュボード", icon: "home", me: true },
    { href: "/my-characters", label: "マイキャラ", icon: "character" },
    { href: "/favorites", label: "お気に入り", icon: "saved" },
    { href: "/me/collection", label: "コレクション", icon: "source", me: true },
    { href: "/diagnosis/history", label: "診断履歴", icon: "diagnosis" },
    { href: "/me/training/history", label: "練習履歴", icon: "history" },
  ];
  return <nav aria-label="マイ機能" className={styles.navWrap}><ul className={styles.nav}>{items.filter(i => showMe || !i.me).map(i =>
    <li key={i.href}><Link href={i.href} aria-current={current === i.href ? "page" : undefined}><VisualIcon kind={i.icon} />{i.label}</Link></li>)}</ul></nav>;
}

export function Section({ title, hint, more, children, id }: { title: string; hint?: string; more?: { href: string; label: string }; children: ReactNode; id?: string }) {
  return <section className={styles.section} id={id} aria-label={title}>
    <div className={styles.sectionHead}><h2>{title}</h2>{more ? <Link href={more.href}>{more.label} →</Link> : null}{hint ? <p>{hint}</p> : null}</div>
    {children}
  </section>;
}

export function Empty({ icon, title, body, cta, second }: { icon: IconKind; title: string; body: string; cta?: { href: string; label: string }; second?: { href: string; label: string } }) {
  return <div className={styles.empty}><span className={styles.emptyIcon}><VisualIcon kind={icon} /></span><h3>{title}</h3><p>{body}</p>
    {cta || second ? <div className={styles.actions}>{cta ? <Link className={styles.cta} href={cta.href}>{cta.label}</Link> : null}{second ? <Link className={styles.ctaGhost} href={second.href}>{second.label}</Link> : null}</div> : null}</div>;
}

export type TileCharacter = { slug: string; name: string; imageUrl: string | null; nameEn?: string | null };
export function Portrait({ character }: { character: TileCharacter }) {
  return <span className={styles.portrait} aria-hidden="true">{character.imageUrl
    ? <Image src={character.imageUrl} alt="" fill sizes="56px" />
    : character.name.slice(0, 1)}</span>;
}
/** Compact character tile. The whole tile links to the character page; extra controls sit above the link layer. */
export function CharacterTile({ character, badges, sub, actions, href }: { character: TileCharacter; badges?: ReactNode; sub?: ReactNode; actions?: ReactNode; href?: string }) {
  return <div className={styles.tile} data-character-slug={character.slug}>
    <Portrait character={character} />
    <div className={styles.tileBody}>
      <strong><Link className={styles.tileLink} href={href ?? `/characters/${character.slug}`}>{character.name}</Link></strong>
      {badges ? <span style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>{badges}</span> : null}
      {sub ? <small>{sub}</small> : null}
    </div>
    {actions ? <div className={styles.tileActions}>{actions}</div> : null}
  </div>;
}
export const STATUS_BADGE = { main: ["メイン", "badgeMain"], sub: ["サブ", "badgeSub"], learning: ["練習中", "badgeLearning"] } as const;
export function StatusBadge({ status }: { status: keyof typeof STATUS_BADGE }) {
  const [label, cls] = STATUS_BADGE[status];
  return <span className={`${styles.badge} ${styles[cls]}`}>{label}</span>;
}
