"use client";

import { useEffect, useState } from "react";
import { ADS_CONSENT_EVENT, readAdsConsent, writeAdsConsent, type AdsConsent } from "@/lib/ads-consent";

const LABELS: Record<AdsConsent, string> = { granted: "同意中", denied: "同意していません", unset: "未選択" };

/** Footer control, mounted only when ads are enabled. Lets a visitor change or withdraw ad consent at any time. */
export function AdConsentSettings() {
  const [consent, setConsent] = useState<AdsConsent>("unset");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const sync = () => {
      try { setConsent(readAdsConsent(window.localStorage)); } catch { setConsent("denied"); }
    };
    const frame = window.requestAnimationFrame(sync);
    window.addEventListener(ADS_CONSENT_EVENT, sync);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener(ADS_CONSENT_EVENT, sync); };
  }, []);
  function choose(next: AdsConsent) {
    let storage: Storage | null = null;
    try { storage = window.localStorage; } catch { storage = null; }
    if (!writeAdsConsent(storage, next)) { setFailed(true); return; }
    setFailed(false);
    setConsent(next);
    window.dispatchEvent(new Event(ADS_CONSENT_EVENT));
  }
  return (
    <details className="ad-consent-settings">
      <summary>広告の設定</summary>
      <p role="status">広告の表示に使うCookie等への同意：{LABELS[consent]}</p>
      <p>同意しなくても、診断・検索・練習機能は同じように使えます。同意を取り消した後は、すでに読み込まれた広告の仕組みを止めるためページを再読み込みしてください。</p>
      <button type="button" onClick={() => choose("granted")} disabled={consent === "granted"}>同意する</button>{" "}
      <button type="button" onClick={() => choose("denied")} disabled={consent === "denied"}>同意しない・取り消す</button>
      {failed ? <p role="alert">この端末のブラウザに設定を保存できませんでした。</p> : null}
    </details>
  );
}
