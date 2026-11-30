/**
 * V65 (V-1): a 「同じ試合のフル配信」 link points at another YouTube video. It may be shown only when that video is APPROVED
 * in one of the reviewed registries (player / character / tournament rows). PENDING, HOLD, excluded (= not registered) and
 * unknown videos get no link. The clip card itself is unaffected.
 */
type ApprovalRow = { youtubeId: string; publicationApproval: string };

export function approvedYoutubeIds(...groups: ReadonlyArray<ReadonlyArray<ApprovalRow>>): Set<string> {
  const ids = new Set<string>();
  for (const rows of groups) for (const row of rows) if (row.publicationApproval === "APPROVED" && typeof row.youtubeId === "string") ids.add(row.youtubeId);
  return ids;
}

/** Fail closed: no approved set (undefined) means no full-stream link. */
export function isApprovedFullStream(youtubeId: unknown, approved: ReadonlySet<string> | undefined): boolean {
  return typeof youtubeId === "string" && Boolean(approved?.has(youtubeId));
}
