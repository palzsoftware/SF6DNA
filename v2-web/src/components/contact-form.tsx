"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { CONTACT_CATEGORIES, validateContactPayload } from "@/lib/contact-form";
import styles from "./contact-form.module.css";

const HINTS: Record<(typeof CONTACT_CATEGORIES)[number], string> = {
  "不具合報告": "起きたページのURL、使っていた端末・ブラウザ、直前の操作を書いてください。",
  "データ修正依頼": "修正してほしい箇所と内容、確認できる公式情報があれば添えてください。",
  "機能要望": "困っていること、どうなると使いやすいかを書いてください。",
  "プレイヤー・動画情報の修正": "対象のプレイヤー・動画のページURLと、修正してほしい内容を書いてください。",
  "権利・プライバシー": "掲載の削除・訂正、個人情報の開示などのご請求は、対象と内容をできるだけ具体的に書いてください。",
  "その他": "ご用件を書いてください。",
};
type Errors = { message?: string; email?: string; targetUrl?: string };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fieldErrors(message: string, email: string, targetUrl: string): Errors {
  const e: Errors = {};
  const m = message.trim(), mail = email.trim(), url = targetUrl.trim();
  if (m.length < 10) e.message = "内容は10文字以上で入力してください。";
  else if (m.length > 4000) e.message = "内容は4000文字以内で入力してください。";
  if (!EMAIL.test(mail) || mail.length > 254) e.email = "返信先メールアドレスを正しく入力してください。";
  if (url) {
    try { if (!["http:", "https:"].includes(new URL(url).protocol) || url.length > 2048) throw new Error("x"); }
    catch { e.targetUrl = "対象URLは http:// または https:// から入力してください。"; }
  }
  return e;
}

export function ContactForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const id = useId();
  const [category, setCategory] = useState<(typeof CONTACT_CATEGORIES)[number]>(CONTACT_CATEGORIES[0]);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [targetUrl, setTargetUrl] = useState("");
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [result, setResult] = useState<{ kind: "ok" | "ng"; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingRef.current) return;
    const found = fieldErrors(message, email, targetUrl);
    setErrors(found);
    if (Object.keys(found).length) { setResult({ kind: "ng", text: "入力内容を確認してください。赤字の項目を直すと送信できます。" }); return; }
    const payload = { category, message, email, targetUrl, website };
    const validation = validateContactPayload(payload);
    if (!validation.ok) { setResult({ kind: "ng", text: validation.message }); return; }
    sendingRef.current = true;
    setSending(true);
    setResult(null);
    try {
      const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json() as { ok?: boolean; message?: string };
      if (!response.ok || !body.ok) { setResult({ kind: "ng", text: body.message ?? "送信できませんでした。入力内容を残したまま、もう一度お試しください。" }); return; }
      setMessage(""); setTargetUrl(""); setErrors({});
      setResult({ kind: "ok", text: "お問い合わせを受け付けました。返信が必要な場合は、入力いただいたメールアドレスへご連絡します。" });
    } catch {
      setResult({ kind: "ng", text: "送信できませんでした。入力内容を残したまま、通信環境を確認してもう一度お試しください。" });
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  const err = (key: keyof Errors) => errors[key] ? <p className={styles.error} id={`${id}-${key}-err`}>{errors[key]}</p> : null;
  const inv = (key: keyof Errors) => ({ "aria-invalid": errors[key] ? true as const : undefined, "aria-describedby": errors[key] ? `${id}-${key}-err` : undefined });
  return (
    <form className={`contact-form ${styles.form}`} onSubmit={submit} noValidate>
      <p className={styles.hint}><span className={styles.req}>必須</span> の項目は必ず入力してください。</p>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${id}-cat`}>お問い合わせの種類 <span className={styles.req}>必須</span></label>
        <select id={`${id}-cat`} className={styles.control} value={category} onChange={(event) => setCategory(event.target.value as typeof category)}>{CONTACT_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select>
        <p className={styles.hint}>{HINTS[category]}</p>
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${id}-msg`}>内容 <span className={styles.req}>必須</span></label>
        <textarea id={`${id}-msg`} className={styles.control} required minLength={10} maxLength={4000} rows={8} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="10文字以上で入力してください" {...inv("message")} />
        <div className={styles.row}>{err("message") ?? <span />}<span className={styles.count}>{message.trim().length} / 4000</span></div>
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${id}-mail`}>返信先メールアドレス <span className={styles.req}>必須</span></label>
        <input id={`${id}-mail`} className={styles.control} required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} {...inv("email")} />
        {err("email")}
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${id}-url`}>対象ページのURL <span className={styles.opt}>任意</span></label>
        <input id={`${id}-url`} className={styles.control} type="url" inputMode="url" value={targetUrl} onChange={(event) => setTargetUrl(event.target.value)} placeholder="https://..." {...inv("targetUrl")} />
        {err("targetUrl")}
      </div>
      <label className="contact-form__honeypot" aria-hidden="true"><span>ウェブサイト</span><input name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} /></label>
      <p className={styles.privacy}>入力いただいたメールアドレスと内容は、お問い合わせへの対応のために保存します。迷惑行為対策用の情報を含め、保存したデータは180日以内に削除します（詳しくは<Link className="text-link" href="/privacy">プライバシーポリシー</Link>）。パスワードやクレジットカード番号など、不要な個人情報は入力しないでください。</p>
      <div><button className={styles.submit} type="submit" disabled={sending}>{sending ? "送信中…" : "問い合わせを送信"}</button></div>
      {result ? <p className={`${styles.result} ${result.kind === "ok" ? styles.ok : styles.ng}`} role={result.kind === "ok" ? "status" : "alert"} aria-live="polite">{result.text}</p> : null}
    </form>
  );
}
