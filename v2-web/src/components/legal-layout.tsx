import Link from "next/link";
import type { ReactNode } from "react";
import { VisualIcon } from "@/components/visual-icon";
import styles from "./legal-layout.module.css";

export type LegalSection = { id: string; title: string; body: ReactNode };
const RELATED = [
  { href: "/terms", label: "利用規約", icon: "source" }, { href: "/privacy", label: "プライバシーポリシー", icon: "check" },
  { href: "/disclaimer", label: "免責事項", icon: "attention" }, { href: "/sources", label: "情報源", icon: "search" },
  { href: "/contact", label: "お問い合わせ", icon: "saved" },
] as const;

/** Shared frame for terms / privacy / disclaimer: hero, table of contents (side on PC, collapsible on phones), readable body, related pages. */
export function LegalLayout({ eyebrow, title, lead, sections, enacted, current }: { eyebrow: string; title: string; lead?: string; sections: LegalSection[]; enacted?: string; current: string }) {
  const toc = <ol>{sections.map(s => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}</ol>;
  return (
    <div className="site-shell page-stack">
      <section className="hero compact-hero"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{lead ? <p>{lead}</p> : null}</section>
      <div className={styles.layout}>
        <nav className={styles.toc} aria-label="目次"><strong>目次</strong>{toc}</nav>
        <details className={styles.mobileToc}><summary>目次を開く</summary>{toc}</details>
        <article className={styles.doc}>
          {sections.map(s => <section key={s.id} id={s.id} tabIndex={-1}><h2>{s.title}</h2>{s.body}</section>)}
          {enacted ? <p className={styles.meta}>制定日: {enacted}</p> : null}
          <nav aria-label="関連ページ"><ul className={styles.related}>{RELATED.filter(r => r.href !== current).map(r => <li key={r.href}><Link href={r.href}><VisualIcon kind={r.icon} />{r.label}</Link></li>)}</ul></nav>
        </article>
      </div>
    </div>
  );
}
