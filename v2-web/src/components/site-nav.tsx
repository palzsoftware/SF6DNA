"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/characters", label: "キャラクター" },
  { href: "/diagnosis", label: "診断" },
  { href: "/me/training", label: "15分練習", cta: true },
  { href: "/search", label: "検索" },
  { href: "/players", label: "プレイヤー" },
  { href: "/videos", label: "動画" },
] as const;

/** Desktop global navigation: current-section state (not colour-only: underline + aria-current), one primary action, account link separated. */
export function SiteNav() {
  const pathname = usePathname() ?? "/";
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <nav className="site-nav desktop-global-nav" aria-label="主要ナビゲーション">
      {items.map((item) => (
        <Link key={item.href} href={item.href} className={"cta" in item && item.cta ? "nav-cta" : undefined} aria-current={active(item.href) ? "page" : undefined}>{item.label}</Link>
      ))}
      <span className="nav-sep" aria-hidden="true" />
      <Link href="/auth" aria-current={active("/auth") ? "page" : undefined}>ログイン・アカウント</Link>
    </nav>
  );
}
