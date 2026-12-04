import { StrategyCardScroll } from "./strategy-card-scroll";
import { StrategyCardGroup } from "./strategy-card-group";
import { groupStrategyCards } from "@/lib/strategy-card-grouping";
import { StrategyCard } from "./strategy-card";
import { StrategyCommandIcons } from "./strategy-command-icons";
import { strategyResearchDisplay } from "@/lib/strategy-research-display";
import { listStrategyResearchCards, safeStrategyResearchSource, type StrategyResearchCard, type StrategySlotKind } from "@/lib/strategy-research-contract";

/**
 * Review-only (Dev/Preview) research cards rendered through the shared StrategyCard.
 * Research IDs are not DB IDs: no favorite/training records or detail routes are created.
 * All numbers are source-reported reference values ("参考") or "未確認"; nothing is marked verified.
 */
export type StrategyMoveLinks = Readonly<Record<string, readonly { name: string; href: string }[]>>;

export function CharacterStrategyResearchGrid({ characterSlug, kind, moveLinks, reviewDescriptions, reviewedCards = [] }: { characterSlug: string; kind: StrategySlotKind; moveLinks?: StrategyMoveLinks; reviewDescriptions?: Readonly<Record<string, string>>; reviewedCards?: readonly StrategyResearchCard[] }) {
  const cards = [...listStrategyResearchCards(characterSlug, kind), ...reviewedCards];
  if (!cards.length) return null;
  const renderCard = (card: (typeof cards)[number]) => {
        const display = strategyResearchDisplay(card);
        const description = reviewDescriptions?.[card.id] ?? display.description;
        const links = moveLinks?.[card.id];
        const sourceUrl = safeStrategyResearchSource(card.sourceUrl);
        return <div key={card.id} data-reference-card-id={card.id.startsWith("local-review:") ? undefined : card.id}>
          <StrategyCard
            kind={kind}
            title={display.title}
            category={card.categoryLabel}
            control={display.controlLabel}
            media={null}
            facts={display.metrics.map(metric => [kind === "counter" && metric.label === "相手ガード時" ? "ガード後の相手F" : metric.label, metric.value] as const)}
            keyCondition={display.condition && display.condition !== "未確認" ? display.condition : null}
            opponent={kind === "counter" && display.commandRole.startsWith("相手") ? card.characterName : null}
            // Upper row: icons from official commands (HOLD → "コマンド確認中"). Lower row: Japanese move names.
            commandIcons={display.iconSteps?.length ? <StrategyCommandIcons steps={display.iconSteps} names={display.commandJapanese} /> : null}
            commandJa={display.commandJapanese ? (kind === "counter" && display.commandRole.startsWith("相手") ? `${card.characterName}の${display.commandJapanese.replace(/^相手[:：]\s*/, "")}` : display.commandJapanese) : null}
            body={description ? `${display.referenceNotice}。${description}` : null}
            details={[
              ["成立条件", display.condition || "未確認"],
              ["位置", card.position || "未確認"],
              ["手順の扱い", display.commandRole],
              ["原表記", card.commandRaw || "未確認"],
              ["対応バージョン", `参考資料: ${card.referenceVersion}`],
              ...(links?.length ? [["参照技", <span key="phase2-moves">{links.map(link => <a key={link.href} href={link.href}>{link.name} </a>)}</span>] as const] : []),
              ["検証状態", "参考値・実機未検証"],
              ...(card.caution ? [["注意", card.caution] as const] : []),
              ["情報源", sourceUrl ? <a href={sourceUrl} target="_blank" rel="noopener noreferrer">参考資料（本文未照合の場合あり）</a> : "未確認"],
            ]}
          />
        </div>;
  };
  return <div data-strategy-research-reference="true">
    <p>参考攻略（実機未検証）。数値は参考資料の記載値です。現行バージョンの成立や操作方式は確認中です。</p>
    {(() => {
      const byId = new Map(cards.map(card => [card.id, card] as const));
      const groups = groupStrategyCards(cards);
      return <StrategyCardScroll label={cards[0].categoryLabel} count={groups.length}>
        {groups.map(group => <StrategyCardGroup key={group.key} kind={kind} title={group.title}
          routes={group.children.map(child => ({ ...child, node: renderCard(byId.get(child.id)!) }))} />)}
      </StrategyCardScroll>;
    })()}
  </div>;
}
