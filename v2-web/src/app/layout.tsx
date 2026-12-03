import type { Metadata } from "next";
import Link from "next/link";
import { DnaGlyph } from "@/components/brand-graphics";
import { MobileDock } from "@/components/mobile-dock";
import { MobileGlobalMenu } from "@/components/mobile-global-menu";
import { AppearanceSelector, ThemeSelector } from "@/components/theme-selector";
import "./globals.css";
import "./tools.css";
import "./visual-refresh.css";
import "./image-performance.css";
import "./ux-refresh.css";
import "./product-refresh.css";
import "./character-overview-refresh.css";
import "./mobile-refresh.css";
import "./theme.css";
import "./training-lab-refresh.css";
import "./page-experience.css";
import "./unified-design.css";
import "./brand-system.css";

// Runs in the document head before paint. An absent choice keeps the established dark default.
const themeInit = `(function(){var m='dark',a='standard';try{m=localStorage.getItem('sf6dna-color-mode')||'dark';a=localStorage.getItem('sf6dna-theme')||'standard';}catch(e){}if(m!=='light'&&m!=='dark'&&m!=='system')m='dark';if(a!=='standard'&&a!=='fighter'&&a!=='cute-pink'&&a!=='monochrome')a='standard';var d=m==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):m;document.documentElement.dataset.theme=d;document.documentElement.dataset.resolvedColorMode=d;document.documentElement.dataset.colorMode=m;document.documentElement.dataset.appearance=a;})();`;

function getMetadataBase() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const vercelUrl = process.env.VERCEL_URL?.trim();
  for (const candidate of [explicit, vercelUrl && `https://${vercelUrl}`]) {
    if (!candidate) continue;
    try {
      const base = new URL(candidate);
      if (["https:", "http:"].includes(base.protocol) && !base.username && !base.password &&
          base.pathname === "/" && !base.search && !base.hash) return base;
    } catch {
      // Try the deployment URL when the explicit site URL is malformed.
    }
  }
  return undefined;
}

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  robots: process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production"
    ? { index: false, follow: false, noarchive: true }
    : undefined,
  title: {
    default: "SF6DNA",
    template: "%s | SF6DNA",
  },
  description:
    "Street Fighter 6の診断で課題を見つけ、今日の練習を決める。キャラクターの技やプレイヤー、関連動画も探せます。",
  openGraph: {
    type: "website",
    siteName: "SF6DNA",
    title: "SF6DNA",
    description:
      "Street Fighter 6の診断で課題を見つけ、今日の練習を決める。キャラクターの技やプレイヤー、関連動画も探せます。",
  },
  twitter: {
    card: "summary_large_image",
    title: "SF6DNA",
    description:
      "Street Fighter 6の診断で課題を見つけ、今日の練習を決める。キャラクターの技やプレイヤー、関連動画も探せます。",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeInit }} /></head>
      <body data-ui="unified-20261030">
        <a className="skip-link" href="#main-content">本文へ移動</a>
        <header className="site-header">
          <div className="site-shell site-header__inner">
            <Link className="site-brand" href="/" aria-label="SF6DNA ホーム"><DnaGlyph /><span className="site-brand__word">SF6<b>DNA</b></span></Link>
            <nav className="site-nav desktop-global-nav" aria-label="主要ナビゲーション">
              <Link href="/characters">キャラクター</Link>
              <Link href="/diagnosis">診断</Link>
              <Link href="/me/training">15分練習</Link>
              <Link href="/search">検索</Link>
              <Link href="/players">プレイヤー</Link>
              <Link href="/videos">動画</Link>
              <Link href="/auth">ログイン・アカウント</Link>
            </nav>
            <MobileGlobalMenu>
            <nav className="site-nav" aria-label="モバイル探索メニュー">
              <Link href="/characters">キャラクター</Link>
              <Link href="/diagnosis">診断</Link>
              <Link href="/me/training">15分練習</Link>
              <Link href="/search">検索</Link>
              <Link href="/players">プレイヤー</Link>
              <Link href="/videos">動画</Link>
              <Link href="/auth">ログイン・アカウント</Link>
            </nav>
            </MobileGlobalMenu>
            <details className="display-settings" name="site-header-panels"><summary>表示設定</summary><div className="display-settings__body"><ThemeSelector /><AppearanceSelector /></div></details>
          </div>
        </header>
        <main id="main-content" tabIndex={-1}>{children}</main>
        <footer className="site-footer">
          <div className="site-shell site-footer__inner">
            <div className="site-footer__brand"><strong>SF6DNA</strong><p>SF6の情報を、根拠と一緒に。</p></div>
            <nav className="site-footer__nav" aria-label="補助ナビゲーション">
              <div><strong>ガイド</strong><Link href="/about">SF6DNAについて</Link><Link href="/faq">よくある質問</Link><Link href="/feedback">フィードバック</Link></div>
              <div><strong>練習とコンテンツ</strong><Link href="/diagnosis">診断</Link><Link href="/me/training">15分練習</Link><Link href="/characters">キャラクター</Link><Link href="/players">プレイヤー</Link><Link href="/videos">動画</Link></div>
              <div><strong>情報と方針</strong><Link href="/sources">情報源</Link><Link href="/privacy">プライバシー</Link><Link href="/terms">利用規約</Link><Link href="/disclaimer">免責事項</Link></div>
              <div><strong>その他</strong><Link href="/changelog">更新履歴</Link><Link href="/contact">お問い合わせ</Link><Link href="/auth">アカウント</Link></div>
            </nav>
          </div>
        </footer>
        <MobileDock />
      </body>
    </html>
  );
}
