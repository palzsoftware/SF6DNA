"use client";
import Link from "next/link";
import { useEffect } from "react";
import { CHARACTER_DETAIL_TABS, LEGACY_ANCHOR_TAB, type CharacterDetailTab } from "@/lib/character-detail-tabs";

/** Tab links are plain navigations (?tab=…): the server renders only the selected tab, so browser back/forward
 * and direct links work and nothing from the other tabs is sent to the browser. */
export function CharacterDetailTabs({ basePath, active, className, linkClassName, activeClassName }: { basePath: string; active: CharacterDetailTab; className?: string; linkClassName?: string; activeClassName?: string }) {
  // Old bookmarks such as /characters/elena#pilot-moves open the tab that holds that section.
  useEffect(() => {
    const id = window.location.hash.replace(/^#/, "");
    const tab = LEGACY_ANCHOR_TAB[id];
    if (tab && tab !== active) window.location.replace(`${basePath}?tab=${tab}#${id}`);
  }, [active, basePath]);
  return <nav className={className} aria-label="キャラクターページの切り替え">
    {CHARACTER_DETAIL_TABS.map((tab) => <Link key={tab.key} href={tab.key === "overview" ? basePath : `${basePath}?tab=${tab.key}`} scroll={false}
      className={`${linkClassName ?? ""} ${tab.key === active ? activeClassName ?? "" : ""}`.trim()} aria-current={tab.key === active ? "page" : undefined}
      data-tab={tab.key}>{tab.label}</Link>)}
  </nav>;
}
