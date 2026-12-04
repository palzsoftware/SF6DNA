import { LegalLayout, type LegalSection } from "@/components/legal-layout";
import { PUBLIC_CONTACT_EMAIL, PUBLIC_CONTACT_MAILTO } from "@/lib/contact";

export const metadata = {
  title: "利用規約",
  description: "SF6DNAの利用条件を定めます。",
};

const sections: LegalSection[] = [
    { id: "s1", title: "利用について", body: (
      <>
        <p>
          利用者は、法令および本規約に従ってSF6DNAを利用するものとします。
        </p>
      </>
    ) },
    { id: "s2", title: "禁止事項", body: (
      <>
        <p>
          不正アクセス、サービス運営を妨害する行為、他者の権利を侵害する行為、
          不正な目的でデータを取得・利用する行為、お問い合わせフォームへの自動送信や大量送信を禁止します。
        </p>
      </>
    ) },
    { id: "s3", title: "コンテンツ", body: (
      <>
        <p>
          SF6DNAに掲載する攻略・キャラクター・プレイヤー等の情報は、
          正確性の確保に努めますが、完全性や恒久的な正確性を保証するものではありません。
        </p>
      </>
    ) },
    { id: "s4", title: "サービスの変更・停止", body: (
      <>
        <p>
          保守、障害、仕様変更その他の理由により、予告なくサービス内容を変更または停止する場合があります。
        </p>
      </>
    ) },
    { id: "s5", title: "規約の変更", body: (
      <>
        <p>
          必要に応じて本規約を変更する場合があります。変更後の内容はSF6DNA上で公開します。
        </p>
      </>
    ) },
    { id: "s6", title: "お問い合わせ", body: (
      <>
        <p>本規約に関するご連絡は、<a className="text-link" href={PUBLIC_CONTACT_MAILTO}>{PUBLIC_CONTACT_EMAIL}</a> へお願いします。</p>
      </>
    ) },
];

export default function TermsPage() {
  return <LegalLayout eyebrow="TERMS" title="利用規約" lead="SF6DNAを利用する際の基本的な条件を定めます。" sections={sections} enacted="2026年9月4日" current="/terms" />;
}
