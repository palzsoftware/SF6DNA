import type { ReactNode } from "react";
import Link from "next/link";

export type SP = Record<string, string | string[] | undefined>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
export const num = (v: string) => (v === "" ? undefined : Number(v));

/** Shown when supplementary official rows were held back because their numbers disagree with the official web row. */
export function HeldNote({ count }: { count: number }) {
  return count > 0 ? <p role="note" data-held-rows={count}><small>公式データの補助行{count}件は、公式の同名の行と数値が一致しないため、照合が終わるまでこの結果に使っていません。</small></p> : null;
}

export function AnalysisHero({ tag, title, children, held = 0 }: { tag: string; title: string; children: ReactNode; held?: number }) {
  return (
    <section className="hero">
      <p className="eyebrow">{tag} · PREVIEW</p>
      <h1>{title}</h1>
      <p>{children}</p>
      <HeldNote count={held} />
      <p><Link href="/tools/analysis">分析ツール一覧へ</Link></p>
    </section>
  );
}

export function CharSelect({ name, value, options, label }: { name: string; value: string; options: { slug: string; name: string }[]; label: string }) {
  return (
    <label>{label}
      <select name={name} defaultValue={value}>
        <option value="">選択</option>
        {options.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
      </select>
    </label>
  );
}

export function Notes({ items, title = "確認事項" }: { items: string[]; title?: string }) {
  return items.length ? <div><strong>{title}</strong><ul>{items.map((w) => <li key={w}>{w}</li>)}</ul></div> : null;
}

export const PATCH_NOTE = "フレーム資料（公式表・2026-10-23取得）の対応Patchは未確認です。結果は参考値で、ゲーム内での確認が必要です。";
