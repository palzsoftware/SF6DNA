import Link from "next/link";
import { ContactForm } from "@/components/contact-form";
import { PUBLIC_CONTACT_EMAIL, PUBLIC_CONTACT_MAILTO } from "@/lib/contact";
import { getSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import styles from "@/components/site-info-ui.module.css";

export const metadata = {
  title: "お問い合わせ",
  description: "SF6DNAへのお問い合わせについてご案内します。",
};

export default async function ContactPage() {
  let accountEmail = "";
  try {
    const supabase = await getSupabaseAuthServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (!error) accountEmail = data.user?.email ?? "";
  } catch {
    // The form remains available without an account email.
  }

  return (
    <div className="site-shell page-stack">
      <section className="hero compact-hero">
        <p className="eyebrow">CONTACT</p>
        <h1>お問い合わせ</h1>
        <p>不具合や掲載情報、権利・プライバシーに関するご連絡を受け付けています。</p>
      </section>
      <div className={styles.contactGrid}>
        <section className={styles.card} aria-label="お問い合わせフォーム">
          <h2>お問い合わせフォーム</h2>
          <p className="data-notice">お問い合わせへの返信に必要なメールアドレスと内容を保存します。ログイン中の場合は、アカウント情報と関連付けて管理します。迷惑行為対策用の情報を含め、保存したデータは180日以内に削除します。</p>
          <ContactForm defaultEmail={accountEmail} />
        </section>
        <aside className={styles.card} aria-label="そのほかの連絡方法">
          <h2>フォームが利用できない場合</h2>
          <p className={styles.muted}>メールでも受け付けています。</p>
          <a className={styles.ghost} href={PUBLIC_CONTACT_MAILTO}>メールで直接問い合わせる（{PUBLIC_CONTACT_EMAIL}）</a>
          <h3>不具合を報告する場合</h3>
          <p className={styles.muted}>問題が起きたページのURL、使っていた端末・ブラウザ、直前に行った操作が分かると調査しやすくなります。</p>
          <p className={styles.muted}>取り扱いの詳細は<Link className="text-link" href="/privacy">プライバシーポリシー</Link>をご覧ください。</p>
        </aside>
      </div>
    </div>
  );
}
