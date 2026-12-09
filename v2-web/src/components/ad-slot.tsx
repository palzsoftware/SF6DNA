"use client";

import { useEffect, useRef, useState } from "react";
import { isValidAdSlotId } from "@/lib/ads-config";
import { ADS_CONSENT_EVENT, readAdsConsent, writeAdsConsent, type AdsConsent } from "@/lib/ads-consent";

/**
 * Responsive ad unit. Renders NOTHING (no space, no script) unless the server decided ads are enabled
 * (`clientId` is passed only then) AND the visitor granted ad consent on this device.
 * Never place inside diagnosis forms, search boxes, move cards or practice controls.
 */
export function AdSlot({ clientId, slotId, label = "広告" }: { clientId: string | null; slotId: string | undefined; label?: string }) {
  const [consent, setConsent] = useState<AdsConsent>("unset");
  const pushed = useRef(false);
  useEffect(() => {
    const sync = () => {
      try { setConsent(readAdsConsent(window.localStorage)); } catch { setConsent("denied"); }
    };
    sync();
    window.addEventListener(ADS_CONSENT_EVENT, sync);
    return () => window.removeEventListener(ADS_CONSENT_EVENT, sync);
  }, []);
  useEffect(() => {
    if (!clientId || !isValidAdSlotId(slotId) || consent !== "granted" || pushed.current) return;
    pushed.current = true;
    if (!document.querySelector("script[data-sf6dna-adsense]")) {
      const s = document.createElement("script");
      s.async = true; s.crossOrigin = "anonymous"; s.dataset.sf6dnaAdsense = "1";
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
      document.head.appendChild(s);
    }
    try { ((window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle ??= []).push({}); } catch { /* ad blocked */ }
  }, [clientId, slotId, consent]);
  if (!clientId || !isValidAdSlotId(slotId)) return null;
  if (consent === "unset") {
    return (
      <aside aria-label="広告の同意" className="info-panel">
        <p>広告の表示にCookie等を使います。広告を表示してよいですか？（診断・検索・練習機能はどちらでも同じように使えます）</p>
        <button type="button" onClick={() => { writeAdsConsent(window.localStorage, "granted"); window.dispatchEvent(new Event(ADS_CONSENT_EVENT)); }}>同意する</button>{" "}
        <button type="button" onClick={() => { writeAdsConsent(window.localStorage, "denied"); window.dispatchEvent(new Event(ADS_CONSENT_EVENT)); }}>同意しない</button>
      </aside>
    );
  }
  if (consent !== "granted") return null;
  return (
    <aside aria-label={label} style={{ minHeight: 100, margin: "16px 0", textAlign: "center" }}>
      <small className="muted">{label}</small>
      <ins className="adsbygoogle" style={{ display: "block" }} data-ad-client={clientId} data-ad-slot={slotId} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  );
}
