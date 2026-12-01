// 自己評価型の質問（good / sometimes / weak / unknown）の回答文を、質問ごとの実戦の言葉で表示するための表示専用の対応表。
// 採点は option の value と score_payload だけで決まる。ここでは label（表示文）だけを差し替え、
// option の id・value・score_payload・並び順は一切変更しない（既存の保存・履歴・採点と互換）。
export type SelfCheckValue = "good" | "sometimes" | "weak" | "unknown";

type Labels = Record<SelfCheckValue, string>;

export const SELF_CHECK_LABELS: Record<string, Labels> = {
  anti_air: {
    good: "対空技（必殺技や通常技）で、安定して落とせる",
    sometimes: "対空を意識しているときは落とせるが、見ていないと食らう",
    weak: "コマンドをミスしたり、タイミングが合わず、あまり落とせない",
    unknown: "何で対空すればよいか分からない・意識したことがない",
  },
  drive_rush_defense: {
    good: "ドライブラッシュを見て、投げ抜けや差し返しなど対処を選べる",
    sometimes: "読めたときは止められるが、そのまま攻められることも多い",
    weak: "ラッシュされると何もできず、ガードで固まってしまう",
    unknown: "ドライブラッシュに何で対応すればよいか分からない",
  },
  impact_response: {
    good: "ドライブインパクトを見て、パリィやインパクト返しで対処できる",
    sometimes: "来ると分かっているときは返せるが、不意に食らうことがある",
    weak: "反応が間に合わず、インパクトをよく食らってしまう",
    unknown: "インパクトへの対処を意識したことがない",
  },
  punish: {
    good: "確定反撃を、技選びからコンボまで安定して入れられる",
    sometimes: "知っている技には反撃できるが、取りこぼしも多い",
    weak: "確反になる技を知らない、または反撃が間に合わないことが多い",
    unknown: "確反を意識したことがない・何が確反か分からない",
  },
  defense: {
    good: "起き上がりや画面端で、ガード・投げ抜け・パリィ・Dリバーサルなどを使い分けられる",
    sometimes: "状況によっては使い分けられるが、同じ守り方になりがち",
    weak: "ガード一辺倒で、投げや連係を食らい続けてしまう",
    unknown: "起き上がりの守り方を意識したことがない",
  },
  offense: {
    good: "相手の反応に合わせて、打撃・投げ・シミーを使い分けられる",
    sometimes: "使い分けようとするが、読まれると同じ択が通らなくなる",
    weak: "攻めが同じパターンに偏り、簡単に止められてしまう",
    unknown: "攻めの択の使い分けを意識したことがない",
  },
  meter: {
    good: "Dゲージ・SAゲージの残りを見て、使いどころを決められる",
    sometimes: "意識はしているが、バーンアウトしたりゲージが余ったりする",
    weak: "ゲージを使い切って、バーンアウトや火力不足になりやすい",
    unknown: "ゲージの使い方を意識したことがない",
  },
  matchup: {
    good: "苦手キャラの主要な技と、確反・割り込みなどの対処を説明できる",
    sometimes: "一部の技には対処できるが、分からない技も多い",
    weak: "何をされているか分からず、対策を立てられない",
    unknown: "キャラ対策を意識したことがない",
  },
  execution: {
    good: "使いたいコンボやセットプレイを、実戦で安定して決められる",
    sometimes: "トレモでは決まるが、実戦では失敗することがある",
    weak: "実戦では入力ミスが多く、狙ったコンボを決められない",
    unknown: "実戦で使うコンボやセットプレイを決めていない",
  },
  neutral: {
    good: "間合いを見て、技を振る・歩く・待つを選べる",
    sometimes: "選べるときもあるが、技を振りすぎたり待ちすぎたりする",
    weak: "差し返しや置き技を食らい続け、どう動くか迷ってしまう",
    unknown: "中距離で何をするか、意識したことがない",
  },
  corner_defense: {
    good: "画面端でも、ガード継続・パリィ・Dリバーサルなど複数の脱出手段がある",
    sometimes: "脱出手段はあるが、状況に合わせた選択が難しい",
    weak: "画面端で固められると、抜け出せない",
    unknown: "画面端からの脱出方法を意識したことがない",
  },
  decision: {
    good: "ラウンド中に相手の癖に気づいて、行動を変えられる",
    sometimes: "癖に気づくこともあるが、対応に結びつかない",
    weak: "相手を見る余裕がなく、同じ展開で負けてしまう",
    unknown: "相手の癖を観察したことがない",
  },
};

// 5区分化（V71）：操作上の問題（コマンドミス・入力の暴発など）を、反応不足・知識不足と分けて選べる質問。
// 得点は既存の weak と同じ（score_payload は DB 側で weak と同値）。原因は option.value = "input_issue" で区別する。
export const INPUT_ISSUE_VALUE = "input_issue";
/**
 * DBを変更せずに選択肢を表示から外す無効化スイッチ（後方互換）。例: ["input_issue"] にすると、操作上の問題の選択肢を出さず、
 * weak は従来の「反応・操作の両方を含む」文へ戻る。保存済み回答・採点・履歴は変わらない。通常は空。
 */
export const DISABLED_OPTION_VALUES: readonly string[] = [];
export const INPUT_ISSUE_LABELS: Record<string, string> = {
  anti_air: "飛びは見えているのに、コマンドをミスして対空が出ないことがある",
  impact_response: "インパクトを返そうとして、入力ミスや暴発で出ないことがある",
  punish: "確反だと分かっていても、入力が間に合わず取りこぼす",
  defense: "投げ抜けやDリバーサルを入力しても、ミスで出ないことがある",
};
// 操作上の問題の選択肢が別にあるとき、weak は「反応・判断が間に合わない」側に限定した文にする。
export const WEAK_WHEN_INPUT_ISSUE_LABELS: Record<string, string> = {
  anti_air: "飛びへの反応が遅れて、ほとんど落とせない",
  impact_response: "反応が間に合わず、インパクトをよく食らってしまう",
  punish: "確反になる技を知らない、または反撃がほとんど間に合わない",
  defense: "ガード一辺倒で、投げや連係を食らい続けてしまう",
};

const SELF_CHECK_VALUES: readonly string[] = ["good", "sometimes", "weak", "unknown"];

/** 質問のスコア項目（例: anti_air）と value から、実戦向けの回答文を返す。対応が無ければ元の label をそのまま返す。 */
export function conciseOptionLabel(scorePayload: Record<string, number>, value: string, fallback: string, hasInputIssueOption = false): string {
  const keys = Object.keys(scorePayload);
  // 複数の軸に得点する選択肢は、キーの並び順で表示が変わらないよう元の label をそのまま使う（V76 DIAG-03）
  if (keys.length !== 1) return fallback;
  const key = keys[0];
  if (value === INPUT_ISSUE_VALUE) return (key && INPUT_ISSUE_LABELS[key]) || fallback;
  if (!SELF_CHECK_VALUES.includes(value)) return fallback;
  if (value === "weak" && hasInputIssueOption && key && WEAK_WHEN_INPUT_ISSUE_LABELS[key]) return WEAK_WHEN_INPUT_ISSUE_LABELS[key];
  const labels = key ? SELF_CHECK_LABELS[key] : undefined;
  return labels ? labels[value as SelfCheckValue] : fallback;
}
