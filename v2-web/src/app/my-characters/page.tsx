import { MyCharacterManager } from "@/components/my-character-manager";
import { MyNav } from "@/components/my-ui";
import { listCharacters } from "@/lib/characters";

export const metadata = {
  title: "マイキャラ",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function MyCharactersPage() {
  const characters = await listCharacters();
  return (
    <div className="site-shell page-stack">
      <section className="hero">
        <p className="eyebrow">MY CHARACTERS</p>
        <h1>マイキャラ</h1>
        <p>メイン・サブ・練習中のキャラクターを設定します。設定したキャラクターが上に並びます。</p>
        <p className="muted">この端末のブラウザに保存します（ログイン中はアカウントごとに分けて保存しますが、端末間では同期されません）。</p>
      </section>
      <MyNav current="/my-characters" />
      <MyCharacterManager characters={characters} />
    </div>
  );
}
