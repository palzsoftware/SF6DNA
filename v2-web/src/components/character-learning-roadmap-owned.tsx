"use client";

import { CharacterLearningRoadmapView } from "@/components/character-learning-roadmap";
import type { CharacterLearningRoadmap } from "@/lib/character-learning-roadmap";
import { usePersonalizationOwner } from "@/lib/use-personalization-owner";

/** Resolves the owner (guest / signed-in user) before reading or writing the on-device learning progress. */
export function CharacterLearningRoadmapOwned({ roadmap, characterName }: { roadmap: CharacterLearningRoadmap; characterName: string }) {
  const { state } = usePersonalizationOwner();
  if (state.status !== "ready") return state.status === "loading" ? <p>読み込み中です。</p> : <p role="alert">この端末の保存先を確認できませんでした。ページを再読み込みしてください。</p>;
  return <CharacterLearningRoadmapView roadmap={roadmap} owner={state.owner} characterName={characterName} />;
}
