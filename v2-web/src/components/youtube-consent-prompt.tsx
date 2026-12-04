"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { YOUTUBE_CONSENT_COOKIE, YOUTUBE_CONSENT_MAX_AGE_SECONDS, YOUTUBE_CONSENT_VALUE } from "@/lib/youtube-consent";
import styles from "./auto-youtube-videos.module.css";

/** Shown instead of the 新着動画 shelf until the visitor agrees. Nothing from the YouTube API is loaded before this. */
export function YouTubeConsentPrompt() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  function agree() {
    setBusy(true);
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${YOUTUBE_CONSENT_COOKIE}=${YOUTUBE_CONSENT_VALUE}; Max-Age=${YOUTUBE_CONSENT_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure}`;
    router.refresh();
  }
  return (
    <section className={styles.panel} data-youtube-consent="required">
      <p className={styles.note}>新着動画は、YouTube API Servicesを利用して公開動画の情報を取得して表示します。表示するには、<a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube利用規約</a>に拘束されることと、<a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Googleプライバシーポリシー</a>に従ってサムネイルの読み込み等でGoogleへ情報が送信される場合があることに同意してください。詳しくは<Link href="/privacy">プライバシーポリシー</Link>をご覧ください。同意しなくても、診断・練習・登録済み動画の一覧など、ほかの機能は利用できます。</p>
      <button type="button" className={styles.more} onClick={agree} disabled={busy}>{busy ? "読み込み中…" : "同意して新着動画を表示"}</button>
    </section>
  );
}

/** Shown with the shelf once consented. Removes the consent cookie and reloads, so the shelf returns to the pre-consent state. */
export function YouTubeConsentWithdraw() {
  const router = useRouter();
  function withdraw() {
    document.cookie = `${YOUTUBE_CONSENT_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
    router.refresh();
  }
  return <p className={styles.note}>新着動画の表示に同意済みです。<button type="button" className={styles.more} onClick={withdraw}>同意を撤回して非表示にする</button></p>;
}
