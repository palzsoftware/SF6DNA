import { NextResponse } from "next/server";
import { recommendCharacters } from "@/lib/character-recommendations";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-json";

const MAX_REQUEST_BYTES = 8_192;
const MAX_SCORE_KEYS = 128;

function sanitizeScores(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (Object.keys(value as Record<string, unknown>).length > MAX_SCORE_KEYS) return null;
  const result: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!/^[a-z0-9_]{1,64}$/.test(key)) continue;
    const score = Number(raw);
    if (!Number.isFinite(score) || score < 0 || score > 100) continue;
    result[key] = score;
  }
  return Object.keys(result).length ? result : null;
}

export async function POST(request: Request) {
  try {
    const body = (await readBoundedJson(request, MAX_REQUEST_BYTES)) as { scores?: unknown; limit?: unknown } | null;
    const scores = sanitizeScores(body?.scores);
    if (!scores) {
      return NextResponse.json({ error: "invalid_scores", recommendations: [] }, { status: 400 });
    }

    const recommendations = await recommendCharacters(scores, Math.min(10, Math.max(1, Math.trunc(Number(body?.limit ?? 5)) || 5)));
    return NextResponse.json({
      recommendations,
      ready: recommendations.length > 0,
      message: recommendations.length
        ? null
        : "verified + published のキャラクター特性マッピングが十分に揃っていません。",
    });
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) return NextResponse.json({ error: "payload_too_large", recommendations: [] }, { status: 413 });
    if (error instanceof SyntaxError) return NextResponse.json({ error: "invalid_json", recommendations: [] }, { status: 400 });
    console.error("[diagnosis/recommend] failed", error);
    return NextResponse.json({ error: "recommendation_failed", recommendations: [] }, { status: 500 });
  }
}
