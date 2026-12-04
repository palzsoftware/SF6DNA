import { publicPageMetadata } from "@/lib/public-page-metadata";
export const metadata = publicPageMetadata("/", {});
import { PracticeContinue } from "@/components/practice-history";
import { HomeStartGuide } from "@/components/home-start-guide";
import { VisualIcon, destinationIcon } from "@/components/visual-icon";
export const dynamic = "force-dynamic";

import Image from "next/image";
import { DnaKeyVisual, FrameBarGraphic } from "@/components/brand-graphics";
import Link from "next/link";
import { AdZone } from "@/components/ad-zone";
import { listCharacters } from "@/lib/characters";
import { pickRandomHeroCharacters } from "@/lib/home-hero";
import { isAnalysisPreviewAllowed } from "@/lib/analysis/preview-guard";

const analysisTools = [
  ["FRAMES", "フレームデータ検索", "全キャラの技を発生・ガード時・持続で絞り込み", "/tools/frames"],
  ["MATCHUP", "キャラ対策ガイド", "自分と相手を選んで、ガード後の反撃候補を確認", "/tools/matchup"],
  ["PUNISH", "確反検索", "相手の技ごとに間に合う反撃の候補を探す", "/tools/punish"],
  ["COMBO", "コンボ検索", "参考攻略カードを始動・位置・条件で絞り込み", "/tools/combo-finder"],
] as const;

const todayActions = [
  {
    phase: "TRAIN",
    accent: "orange",
    title: "今日の15分練習",
    description: "5分のメニューを3つ。トレモで何をやるかが、すぐ決まります。",
    href: "/me/training",
  },
  {
    phase: "DIAGNOSIS",
    accent: "violet",
    title: "自分の課題を診断する",
    description: "質問に答えて、苦手なところと次に練習することを整理します。",
    href: "/diagnosis",
  },
  {
    phase: "CHARACTER",
    accent: "blue",
    title: "キャラクターを調べる",
    description: "特徴や技、使っているプレイヤー、参考動画を確認できます。",
    href: "/characters",
  },
] as const;

const resumeLinks = [
  ["SAVE", "お気に入り", "保存したキャラ", "/favorites"],
  ["MY", "マイキャラ", "使用キャラの設定", "/my-characters"],
  ["HIST", "診断履歴", "前の診断結果", "/diagnosis/history"],
] as const;

const browseLinks = [
  ["SEARCH", "検索", "サイト内を検索", "/search"],
  ["CHARACTER", "キャラクター", "特徴と技を見る", "/characters"],
  ["SOURCE", "情報源", "出典と掲載方針", "/sources"],
] as const;

const learnLinks = [
  {
    phase: "PLAYER ARCHIVE", icon: "player", href: "/players",
    title: "プレイヤー図鑑",
    description: "選手名や所属チーム、使用キャラから探せます。",
    action: "プレイヤー図鑑へ",
  },
  {
    phase: "VIDEO LIBRARY", icon: "video", href: "/videos",
    title: "動画リスト",
    description: "キャラクターや選手から、見たい動画を探せます。",
    action: "動画リストへ",
  },
] as const;

const recentUpdates = [
  ["2026-11-30", "技カードの重複を整理", "同じ技が公式表記と別カードで二重に並ぶ表示を、7キャラクターで解消しました。"],
  ["2026-11-30", "お問い合わせフォームを改善", "送信中の二重送信を防ぎ、失敗しても入力内容が残るようにしました。"],
  ["2026-10-01", "情報源の表示を整理", "公式技表など、リンク先の内容が分かる案内へ調整しました。"],
] as const;

export default async function HomePage() {
  let characters: Awaited<ReturnType<typeof listCharacters>> = [];
  let characterLoadFailed = false;
  try {
    characters = await listCharacters();
  } catch {
    characterLoadFailed = true;
  }
  const heroCharacters = pickRandomHeroCharacters(characters);

  return (
    <div className="site-shell page-stack lab-home">
      {characterLoadFailed || characters.length === 0 ? (
        <p className="data-notice" role="status">キャラクター情報は現在表示できません。</p>
      ) : null}
      <section className="home-hero">
        <DnaKeyVisual />
        <div className="home-hero__copy">
          <p className="eyebrow">SF6DNA / TRAINING LAB</p>
          <h1>自分を<span>次のステップへ</span></h1>
          <p>診断で今の課題を整理して、今日の15分練習でトレモに取り組む。<br />キャラクターの技、プレイヤー図鑑、参考動画もここから探せます。</p>
          <div className="home-hero__actions">
            <Link className="button-primary" href="/me/training">今日の15分練習を始める</Link>
            <Link className="button-secondary" href="/diagnosis">自分の課題を診断する</Link>
          </div>
          <form className="home-hero__search" action="/search" role="search">
            <div className="visual-search-control"><VisualIcon kind="search" /><input className="visual-search-field" name="q" placeholder="キャラクター・プレイヤー・動画を検索（例：JP / 翔）" aria-label="キャラクター・プレイヤー・動画を検索" /></div>
            <button type="submit">検索</button>
          </form>
          <ul className="home-hero__facts" aria-label="SF6DNAでできること">
            {characters.length ? <li><b>{characters.length}</b>キャラクター</li> : null}
            <li><b>15</b>分で終わる練習</li>
            <li><b>診断</b>から課題を整理</li>
          </ul>
        </div>
        <div className="home-hero__visual" role="group" aria-label="SF6キャラクター">
          <div className="lab-dna" aria-hidden="true">{[0,1,2,3,4,5].map((node) => <i key={node} />)}</div>
          <span className="lab-visual-label" aria-hidden="true">FIND YOUR NEXT MOVE</span>
          {heroCharacters.map((character, index) => (
            <Link
              className={`hero-fighter hero-fighter--${String.fromCharCode(97 + index)}`}
              href={`/characters/${character.slug}`}
              key={character.id}
              aria-label={`${character.name}の情報を見る`}
            >
              <Image
                src={character.imageUrl ?? ""}
                alt={character.name}
                fill
                sizes="(max-width: 720px) 58vw, (max-width: 980px) 42vw, 28vw"
                priority={index === 0}
              />
            </Link>
          ))}
        </div>
      </section>

      <HomeStartGuide />

      <section className="daily-section" aria-labelledby="today-title">
        <div className="section-heading">
          <h2 id="today-title">今日やること</h2>
          <p>迷ったら15分練習から。課題がはっきりしないときは、先に診断を。</p>
        </div>
        <div className="daily-grid">
          {todayActions.map((action) => (
            <Link className="daily-card home-purpose-card" data-accent={action.accent} href={action.href} key={action.phase}>
              <span className="daily-card__icon-slot" aria-hidden="true"><VisualIcon kind={action.phase === "TRAIN" ? "training" : action.phase === "DIAGNOSIS" ? "diagnosis" : "character"} /></span>
              <span className="daily-card__phase">{action.phase === "TRAIN" ? "TODAY’S TRAINING" : action.phase}</span>
              {action.phase === "TRAIN" ? <div className="lab-timer" role="group" aria-label="5分の練習を3つ、合計15分">{[1,2,3].map((part) => <span key={part}><b>05</b><small>min</small></span>)}<em>15分で、ひとつ前へ。</em></div> : null}
              <strong>{action.title}</strong>
              <p>{action.description}</p>
              <span className="daily-card__arrow">{action.phase === "TRAIN" ? "練習メニューを見る" : action.title}</span>
            </Link>
          ))}
        </div>
      </section>

      {isAnalysisPreviewAllowed() ? (
        <section className="home-tools" aria-labelledby="tools-title">
          <div className="section-heading">
            <h2 id="tools-title">分析ツール（プレビュー）</h2>
            <p>公式フレーム表をもとにした比較ツールです。対応Patchは未確認のため、結果は参考値です。</p>
          </div>
          <div className="home-tools__grid">
            {analysisTools.map(([tag, title, body, href]) => (
              <Link className="home-tool" href={href} key={href}><small>{tag}</small><b>{title}</b><span>{body}</span><FrameBarGraphic /></Link>
            ))}
          </div>
          <Link className="inline-button button-secondary" href="/tools/analysis">分析ツールの一覧へ</Link>
        </section>
      ) : null}

      <section className="experience-learn" aria-labelledby="learn-title">
        <div className="section-heading">
          <h2 id="learn-title">プレイヤーと動画を探す</h2>
        </div>
        <div className="home-learn-grid">
          {learnLinks.map((item) => (
            <Link className="home-learn-card" href={item.href} key={item.href}>
              <span className="home-learn-icon" aria-hidden="true"><VisualIcon kind={item.icon} /></span>
              <span className="eyebrow">{item.phase}</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <span className="home-learn-action">{item.action}<span aria-hidden="true">→</span></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="experience-continue" aria-labelledby="resume-title">
        <div className="section-heading">
          <h2 id="resume-title">続きから</h2>
          <p>前回の続きから、すぐに再開できます。</p>
        </div>
        <nav className="home-public-nav" aria-label="続きから">
          <PracticeContinue />
          {resumeLinks.map(([icon, title, description, href]) => (
            <Link className="home-public-link" href={href} key={href}>
              <span className="home-public-link__icon" aria-hidden="true">{icon}</span>
              <strong><VisualIcon kind={destinationIcon(href)} />{title}</strong>
              <span>{description}</span>
            </Link>
          ))}
        </nav>
      </section>

      <section className="experience-explore" aria-labelledby="browse-title">
        <div className="section-heading">
          <h2 id="browse-title">情報を探す</h2>
          <p>{characters.length ? `${characters.length}キャラクターの情報や、プレイヤー・動画・情報源を探せます。` : "キャラクター、プレイヤー、動画、情報源を探せます。"}</p>
        </div>

        <nav className="home-public-nav" aria-label="情報を探す">
          {browseLinks.map(([icon, title, description, href]) => (
            <Link className="home-public-link" href={href} key={href}>
              <span className="home-public-link__icon" aria-hidden="true">{icon}</span>
              <strong><VisualIcon kind={destinationIcon(href)} />{title}</strong>
              <span>{description}</span>
            </Link>
          ))}
        </nav>
      </section>


      <section className="experience-updates" aria-labelledby="updates-title">
        <div className="section-heading">
          <h2 id="updates-title">最近の更新</h2>
          <p>最近の変更をお知らせします。</p>
        </div>
        <div className="guide-stack experience-update-strip">
          {recentUpdates.map(([date, title, body]) => (
            <article className="info-panel" key={`${date}-${title}`}>
              <p className="eyebrow">{date}</p>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
        <Link className="inline-button button-secondary" href="/changelog">更新履歴をすべて見る</Link>
      </section>
      <AdZone page="home" slot="home-bottom" />


    </div>
  );
}
