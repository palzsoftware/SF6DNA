"use client";

import { useEffect, useRef, useState } from "react";
import { isValidAdSlotId } from "@/lib/ads-config";

const CONSENT_KEY = "sf6dna-ads-consent";

/**
 * Responsive ad unit. Renders NOTHING (no space, no script) unless the server decided ads are enabled
 * (`clientId` is passed only then) AND the visitor granted ad consent on this device.
 * Never place inside diagnosis forms, search boxes, move cards or practice controls.
 */
export function AdSlot({ clientId, slotId, label = "広告" }: { clientId: string | null; slotId: string | undefined; label?: string }) {
  const [consent, setConsent] = useState<"granted" | "denied" | "unset">("unset");
  const pushed = useRef(false);
  useEffect(() => {
    try {
      const v = window.localStorage.getItem(CONSENT_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setConsent(v === "granted" ? "granted" : v === "denied" ? "denied" : "unset");
    } catch { setConsent("denied"); }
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
        <button type="button" onClick={() => { try { localStorage.setItem(CONSENT_KEY, "granted"); } catch {} setConsent("granted"); }}>同意する</button>{" "}
        <button type="button" onClick={() => { try { localStorage.setItem(CONSENT_KEY, "denied"); } catch {} setConsent("denied"); }}>同意しない</button>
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
