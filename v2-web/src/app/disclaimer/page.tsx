import { LegalLayout, type LegalSection } from "@/components/legal-layout";
import { PUBLIC_CONTACT_EMAIL, PUBLIC_CONTACT_MAILTO } from "@/lib/contact";

export const metadata = {
  title: "免責事項",
  description: "SF6DNAの情報利用に関する免責事項です。",
};

const sections: LegalSection[] = [
    { id: "s1", title: "掲載情報について", body: (
      <>
        <p>
          SF6DNAでは、対象パッチ、出典、公開状態などを確認しながら情報を掲載しますが、
          情報の完全性、最新性、正確性を恒久的に保証するものではありません。
        </p>
      </>
    ) },
    { id: "s2", title: "ゲームアップデート", body: (
      <>
        <p>
          Street Fighter 6のアップデートにより、フレーム、コンボ、対策、仕様等が変更される場合があります。
          実際のゲーム内情報および公式情報もあわせて確認してください。
        </p>
      </>
    ) },
    { id: "s3", title: "損害について", body: (
      <>
        <p>
          SF6DNAの掲載情報を利用したこと、または利用できなかったことによって生じた損害について、
          運営者は法令上認められる範囲で責任を負わないものとします。
        </p>
      </>
    ) },
    { id: "s4", title: "権利表記", body: (
      <>
        <p>
          Street Fighter、Street Fighter 6および関連する名称・画像・商標等の権利は、
          それぞれの権利者に帰属します。
          SF6DNAは非公式のファン向け支援サイトであり、株式会社カプコンの公式サービスではありません。
        </p>
      </>
    ) },
    { id: "s5", title: "掲載情報・権利に関するお問い合わせ", body: (
      <>
        <p><a className="text-link" href={PUBLIC_CONTACT_MAILTO}>{PUBLIC_CONTACT_EMAIL}</a> へご連絡ください。</p>
      </>
    ) },
];

export default function DisclaimerPage() {
  return <LegalLayout eyebrow="DISCLAIMER" title="免責事項" sections={sections} enacted="2026年9月4日" current="/disclaimer" />;
}
