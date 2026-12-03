import type { ReactNode } from "react";

type Entry = Record<string, any>;
const KIND_LABEL: Record<string, string> = { verified_punish: "成立確認済みの反撃", practical_option: "実戦的な選択肢（未確認）", frame_candidate: "フレーム上の候補" };
const SIT_LABEL: Record<string, string> = {
  "after-normal-guard": "通常技ガード後", "after-special-guard": "必殺技ガード後", "after-invincible-guard": "無敵技ガード後", "after-super-guard": "SA・CAガード後",
  "punish-counter-start": "パニッシュカウンター始動", "after-just-parry": "ジャストパリィ後", "after-projectile-just-parry": "飛び道具ジャストパリィ後",
  "projectile-pass-through": "弾抜け", "poke-whiff-punish": "差し返し", "drive-impact-punish-counter": "ドライブインパクトPC", burnout: "バーンアウト中",
};
const show = (v: unknown): ReactNode => (v == null || v === "" ? "未確認" : String(v));

/** Display-only. Renders nothing when there are no reviewed entries (no empty shell). Unknown values are shown as 未確認, never filled in. */
export function CounterplayPanel({ groups }: { groups: Record<string, Entry[]> }) {
  const order = ["verified_punish", "practical_option", "frame_candidate"];
  if (order.every((k) => !(groups[k]?.length))) return null;
  return (
    <section className="cp" aria-labelledby="cp-title">
      <h2 id="cp-title">実戦対策</h2>
      {order.map((k) => (groups[k]?.length ? (
        <div key={k} className={`cp-group cp-group--${k}`}>
          <h3>{KIND_LABEL[k]}</h3>
          <ul className="cp-list">
            {groups[k].map((e) => (
              <li key={e.id} className="cp-item">
                <div className="cp-item__head"><strong>{SIT_LABEL[e.situation] ?? e.situation}</strong><span className="mu-tag">{e.verification === "in_game_verified" ? "実機確認済み" : e.verification === "source_checked" ? "出典確認済み" : "参考・未検証"}</span></div>
                <p className="cp-defense">{e.defense}</p>
                {e.starter?.label ? <p>反撃始動: <b>{e.starter.label}</b>{e.comboRoute ? <> → <span className="cp-route">{e.comboRoute}</span></> : null}</p> : null}
                <dl className="cp-facts">
                  <div><dt>距離</dt><dd>{show(e.distance)}</dd></div>
                  <div><dt>位置</dt><dd>{show(e.position)}</dd></div>
                  <div><dt>ゲージ</dt><dd>{show(e.gauge)}</dd></div>
                  <div><dt>ダメージ</dt><dd>{e.damage ? `${e.damage.value}（${e.damage.patch}）` : "未確認"}</dd></div>
                  <div><dt>失敗時のリスク</dt><dd>{show(e.risk)}</dd></div>
                  <div><dt>対応Patch</dt><dd>{show(e.patch)}</dd></div>
                </dl>
                {e.conditions?.length ? <details className="mu-detail"><summary>成立条件</summary><ul>{e.conditions.map((c: string) => <li key={c}>{c}</li>)}</ul></details> : null}
                {e.sources?.length ? <p className="cp-src">出典: {e.sources.join(" / ")}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null))}
    </section>
  );
}
