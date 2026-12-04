import { LegalLayout, type LegalSection } from "@/components/legal-layout";
import { PUBLIC_CONTACT_EMAIL, PUBLIC_CONTACT_MAILTO } from "@/lib/contact";

export const metadata = {
  title: "プライバシーポリシー",
  description: "SF6DNAの個人情報・利用情報の取り扱いについて説明します。",
};

const sections: LegalSection[] = [
    { id: "s1", title: "取得する情報", body: (
      <>
        <p>
          アカウント機能を利用する場合、認証に必要な情報やプロフィール情報を取り扱う場合があります。
          また、診断結果や保存機能など、利用者自身がSF6DNAへ登録・保存した情報を取り扱う場合があります。
          お問い合わせフォームでは、種類、内容、返信先メールアドレス、任意で入力した対象ページURLを取得します。
          ログイン中に送信した場合は、利用中のアカウントを識別する情報を関連付けます。
        </p>
      </>
    ) },
    { id: "s2", title: "利用目的", body: (
      <>
        <p>
          サービスの提供、保存機能の実現、不具合調査、セキュリティ確保、
          利便性向上、お問い合わせへの対応、迷惑送信の防止のために必要な範囲で利用します。
        </p>
      </>
    ) },
    { id: "s3", title: "外部サービス", body: (
      <>
        <p>
          SF6DNAでは、ホスティング、データベース、認証などの提供に外部サービスを利用する場合があります。
          その場合、サービス提供に必要な範囲で各事業者により情報が処理されることがあります。
        </p>
      </>
    ) },
    { id: "s4", title: "保存期間", body: (
      <>
        <p>
          情報はサービス提供・安全性確保・法令上必要な期間などを考慮して保持し、
          不要となった情報は適切な方法で削除または匿名化する方針です。
          お問い合わせデータと、IPアドレスを復元できない形にした迷惑送信対策用の識別情報は、送信から180日以内に削除します。
        </p>
      </>
    ) },
    { id: "s5", title: "変更", body: (
      <>
        <p>
          本ポリシーは、サービス内容や利用する外部サービスの変更に応じて更新する場合があります。
        </p>
      </>
    ) },
    { id: "s6", title: "プライバシーに関するお問い合わせ", body: (
      <>
        <p><a className="text-link" href={PUBLIC_CONTACT_MAILTO}>{PUBLIC_CONTACT_EMAIL}</a> へご連絡ください。</p>
      </>
    ) },
];

export default function PrivacyPage() {
  return <LegalLayout eyebrow="PRIVACY" title="プライバシーポリシー" lead="SF6DNAにおける利用者情報の取り扱いについて定めます。" sections={sections} enacted="2026年9月4日" current="/privacy" />;
}
