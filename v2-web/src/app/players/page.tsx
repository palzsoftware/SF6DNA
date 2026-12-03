import { publicPageMetadata } from "@/lib/public-page-metadata";
export const dynamic = "force-dynamic";

import { AdZone } from "@/components/ad-zone";
import { listDirectoryPlayers } from "@/lib/players";
import { PlayerDirectory } from "@/components/player-directory";
import styles from "./players.module.css";

export const metadata = publicPageMetadata("/players", { title: "プレイヤー図鑑", description: "SF6のプロ、競技プレイヤー、キャラ職人、配信者などを使用キャラクターや参考情報と合わせて探せます。" });

export default async function PlayersPage() {
  const players = await listDirectoryPlayers();
  return <div className={`site-shell page-stack ${styles.playerPage}`}>
    <section className={`hero ${styles.listHero}`}><p className="eyebrow">PLAYERS</p><h1>プレイヤー図鑑</h1><p>使用キャラクターやチーム、地域からプレイヤーを探せます。</p></section>
    {players.length ? <><PlayerDirectory players={players} /><AdZone page="players" slot="players-bottom" /></> : <div className="empty-state"><p>掲載中のプレイヤーはまだいません。</p></div>}
  </div>;
}
