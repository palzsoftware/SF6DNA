"use client";

import { Empty, MY_STYLES as m } from "@/components/my-ui";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { deleteDiagnosisHistory, getDiagnosisHistory, type DiagnosisHistoryRecord } from "@/lib/local-user-tools";
import { buildHistoryDailyTrainingHref } from "@/lib/daily-training";
import { usePersonalizationOwner } from "@/lib/use-personalization-owner";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { diagnosisAxisLabel } from "@/lib/diagnosis-axis-labels";
import { createOwnerResponseFence, deleteSupabaseDiagnosisHistory, readSupabaseDiagnosisHistory, type DbDiagnosisHistoryRecord, type DiagnosisHistoryDeleteResult, type DiagnosisHistorySupabaseClient } from "@/lib/diagnosis-history-supabase";

type HistoryViewRecord = DiagnosisHistoryRecord | DbDiagnosisHistoryRecord;

function ownerKey(owner: string | null) { return owner ?? "unresolved"; }
/** Same name as the result screen. Account rows carry only the key; a stored local label is kept only for an unknown key. */
function resultLabel(item: { key: string; label?: string }) {
  const label = diagnosisAxisLabel(item.key);
  return label === item.key && item.label ? item.label : label;
}

/** Where the history lives, matching what is actually saved: the account when signed in, this browser otherwise. */
export function DiagnosisHistoryStorageNote() {
  const { state, isCurrent } = usePersonalizationOwner();
  if (state.status !== "ready" || !isCurrent()) return <p className="muted">完了した診断の上位の結果を履歴として表示します。</p>;
  return state.owner === "guest"
    ? <p className="muted">ログインしていないため、完了した診断の上位の結果をこのブラウザ内に最大50件保存しています。アカウントには保存されないため、ほかの端末やブラウザでは表示されません。</p>
    : <p className="muted">ログイン中のため、完了した診断の上位の結果はアカウントに保存されます。新しい順に最大50件を表示します。</p>;
}
function historyClient() { return getSupabaseBrowserClient() as unknown as DiagnosisHistorySupabaseClient; }

export function DiagnosisHistoryTool() {
  const [records, setRecords] = useState<HistoryViewRecord[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [actionFailed, setActionFailed] = useState(false);
  const [loadedOwner, setLoadedOwner] = useState<string | null>(null);
  const requestFence = useRef(createOwnerResponseFence());
  const { state: ownerState, isCurrent } = usePersonalizationOwner();

  useEffect(() => {
    let active = true;
    const fence = requestFence.current;
    const timer = window.setTimeout(() => {
      if (!active) return;
      setReady(false);
      setFailed(false);
      setActionFailed(false);
      setRecords([]);
      setLoadedOwner(null);
      if (ownerState.status === "loading") return;
      if (ownerState.status !== "ready" || !isCurrent()) {
        setFailed(true);
        setReady(true);
        return;
      }

      const key = ownerKey(ownerState.owner);
      const token = fence.begin(key);
      const finish = (next: HistoryViewRecord[] | null) => {
        if (!active || !fence.isCurrent(token, key, isCurrent)) return;
        if (next === null) setFailed(true);
        else {
          setRecords(next);
          setLoadedOwner(key);
        }
        setReady(true);
      };

      if (ownerState.owner === "guest") {
        finish(getDiagnosisHistory("guest"));
      } else {
        try {
          void readSupabaseDiagnosisHistory(ownerState.owner, historyClient())
            .then(result => finish(result.status === "ok" ? result.records : null))
            .catch(() => finish(null));
        } catch {
          finish(null);
        }
      }
    }, 0);
    return () => { active = false; window.clearTimeout(timer); fence.invalidate(); };
  }, [ownerState, isCurrent]);

  async function remove(id: string) {
    if (ownerState.status !== "ready" || !isCurrent() || loadedOwner !== ownerKey(ownerState.owner)) {
      setActionFailed(true);
      return;
    }
    setActionFailed(false);
    if (ownerState.owner === "guest") {
      if (!deleteDiagnosisHistory("guest", id)) {
        setActionFailed(true);
        return;
      }
      const next = getDiagnosisHistory("guest");
      if (next === null) setActionFailed(true);
      else setRecords(next);
    } else {
      let result: DiagnosisHistoryDeleteResult;
      try {
        result = await deleteSupabaseDiagnosisHistory(ownerState.owner, id, historyClient());
      } catch {
        setActionFailed(true);
        return;
      }
      if (!isCurrent() || loadedOwner !== ownerKey(ownerState.owner)) return;
      if (result.status !== "deleted") {
        setActionFailed(true);
        return;
      }
      setRecords(current => current.filter(record => record.id !== id));
    }
  }

  const currentOwner = ownerState.status === "ready" && isCurrent() ? ownerKey(ownerState.owner) : null;
  if (ownerState.status === "loading") return <p className={m.muted} role="status">診断履歴を読み込んでいます。</p>;
  if (failed || ownerState.status !== "ready" || !isCurrent()) return <div className={m.empty} role="alert"><h3>診断履歴を確認できません</h3><p>認証状態または保存状態を確認してから、もう一度お試しください。Guest履歴を本人履歴として読み替えることはありません。</p></div>;
  if (!ready || !currentOwner || loadedOwner !== currentOwner) return <p className={m.muted} role="status">診断履歴を読み込んでいます。</p>;
  return <DiagnosisHistoryView records={records} guest={ownerState.owner === "guest"} actionFailed={actionFailed} onRemove={id => void remove(id)} />;
}

/** Presentation only: loading, ownership checks and deletion stay in DiagnosisHistoryTool. */
export function DiagnosisHistoryView({ records, guest, actionFailed, onRemove }: { records: HistoryViewRecord[]; guest: boolean; actionFailed: boolean; onRemove: (id: string) => void }) {
  const retryNotice = actionFailed ? <p className={m.note} role="alert">削除を完了できませんでした。履歴は画面に保持しています。状態を確認してから再度お試しください。</p> : null;
  if (!records.length) return <>{retryNotice}<Empty icon="diagnosis" title="診断履歴はまだありません" body={`診断を最後まで完了すると、${guest ? "このブラウザ内" : "アカウント"}に結果の概要が保存されます。`} cta={{ href: "/diagnosis", label: "診断をはじめる" }} second={{ href: "/me/training", label: "今日の15分練習へ" }} /></>;
  const latest = records[0];
  return (
    <div className={m.section} style={{ gap: 16 }}>
      {retryNotice}
      <div className={m.panel} aria-label="履歴の概要"><p className={m.muted} style={{ margin: 0 }}>保存されている診断 <strong style={{ color: "var(--text)", fontSize: "1.3rem" }}>{records.length}</strong> 件・最新の診断日 <time dateTime={latest.completedAt}>{new Date(latest.completedAt).toLocaleDateString("ja-JP")}</time></p></div>
      <ol className={m.timeline}>
        {records.map((record) => {
          const top = Math.max(1, ...record.topResults.map(item => item.score));
          const practiceHref = buildHistoryDailyTrainingHref(record.diagnosisType, record.topResults);
          return <li key={record.id} data-done="1">
            <div className={m.when}><time dateTime={record.completedAt}><strong>{new Date(record.completedAt).toLocaleString("ja-JP")}</strong></time><span className={m.badge}>{record.diagnosisType === "improvement" ? "課題診断" : "タイプ診断"}</span></div>
            <h2 style={{ margin: 0, fontSize: "1.05rem" }}>{record.diagnosisTitle}</h2>
            {record.topResults.length ? <div style={{ display: "grid", gap: 6 }}>
              <span className={m.muted}>{record.diagnosisType === "improvement" ? "優先して練習する項目" : "回答の傾向"}</span>
              <ol style={{ display: "grid", gap: 6, margin: 0, padding: 0, listStyle: "none" }}>{record.topResults.map((item, index) => <li key={item.key} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: "2px 8px" }}>
                <strong>{index + 1}. {resultLabel(item)}</strong><span className={m.muted}>{item.score}</span>
                <span aria-hidden="true" style={{ gridColumn: "1 / -1", height: 6, borderRadius: 3, background: "var(--border)", overflow: "hidden" }}><i style={{ display: "block", height: "100%", width: `${Math.max(6, Math.round(item.score / top * 100))}%`, background: "var(--accent)" }} /></span>
              </li>)}</ol></div>
              : <p className={m.muted} style={{ margin: 0 }}>{record.diagnosisType === "improvement" ? "優先して練習する項目は記録されませんでした。" : "強い傾向は記録されませんでした。"}</p>}
            <div className={m.actions}>
              {practiceHref ? <Link className={m.cta} href={practiceHref}>この結果で今日の15分練習へ</Link> : null}
              {record.diagnosisSlug ? <Link className={m.ctaGhost} href={`/diagnosis/${record.diagnosisSlug}`}>もう一度診断する</Link> : null}
              <button className={`${m.small} ${m.danger}`} type="button" onClick={() => onRemove(record.id)} aria-label={`${new Date(record.completedAt).toLocaleDateString("ja-JP")}の診断履歴を削除`}>削除</button>
            </div>
          </li>;
        })}
      </ol>
    </div>
  );
}
