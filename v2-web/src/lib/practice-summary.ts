import { getJstDateKey } from "@/lib/daily-training";
import type { PracticeSession } from "@/lib/daily-practice";

/** Read-only summaries of sessions that already exist. Nothing is estimated: a day is "done" only if a saved session of that plan date has completedAt. */
export type WeekDay = { dateKey: string; label: string; state: "done" | "part" | "none" };
const WEEKDAY = ["日", "月", "火", "水", "木", "金", "土"];

export function weekStrip(sessions: readonly PracticeSession[], now: Date): WeekDay[] {
  const days: WeekDay[] = [];
  for (let back = 6; back >= 0; back--) {
    const at = new Date(now.getTime() - back * 86400000);
    const dateKey = getJstDateKey(at);
    const mine = sessions.filter(s => s.plan.dateKey === dateKey);
    const [y, m, d] = dateKey.split("-").map(Number);
    days.push({ dateKey, label: WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()], state: mine.some(s => s.completedAt) ? "done" : mine.length ? "part" : "none" });
  }
  return days;
}
export function practiceTotals(sessions: readonly PracticeSession[]) {
  return { total: sessions.length, completed: sessions.filter(s => s.completedAt).length };
}
export function todaySession(sessions: readonly PracticeSession[], now: Date): PracticeSession | null {
  const key = getJstDateKey(now);
  return sessions.find(s => s.plan.dateKey === key) ?? null;
}
