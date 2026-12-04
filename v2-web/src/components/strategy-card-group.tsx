"use client";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { AddToCollectionButton } from "./add-to-collection-button";
import { AXIS_LABEL, availableAxes, childMatches, type AxisKey, type RouteChild } from "@/lib/strategy-card-grouping";
import type { StrategyCardKind } from "./strategy-card";
import { StrategyTagIcon } from "./strategy-tag-icon";
import { strategyTagFor } from "@/lib/strategy-tags";
import styles from "./strategy-card-group.module.css";

export type GroupChild = RouteChild & { node: ReactNode };
export type ReferenceVideo = { id: string; title: string; channel?: string | null; url: string; thumbnailUrl?: string | null; timestamp?: string | null };

/**
 * Parent card with switchable child routes. Every child keeps its own record id (anchor `#route-<id>`), and the
 * saved Collection item is the selected child, not the parent. Child content is server-rendered; only the selected
 * child is shown, so media inside hidden children is never requested. A group with one child is just that card.
 */
export function StrategyCardGroup({ kind, title, routes: children, references = {} }: {
  kind: StrategyCardKind; title: string; routes: GroupChild[]; references?: Readonly<Record<string, readonly ReferenceVideo[]>>;
}) {
  const groupId = useId();
  const [selected, setSelected] = useState(children[0].id);
  // An axis whose values map one-to-one onto the routes (e.g. 弱/中/強 when each route is one strength) would only repeat the
  // route switcher, so it is dropped: the strength is chosen in exactly one place.
  const axes = useMemo(() => availableAxes(children).filter(({ axis, values }) =>
    !(values.length === children.length && values.every(value => children.filter(child => childMatches(child, axis, value)).length === 1))), [children]);
  const [filters, setFilters] = useState<Partial<Record<AxisKey, string>>>({});
  const multi = children.length > 1;

  useEffect(() => {
    // Direct links keep working: #route-<id> (or the legacy card id anchor) selects that child on arrival.
    const apply = () => {
      const id = decodeURIComponent(window.location.hash.replace(/^#(route-)?/, ""));
      if (children.some(child => child.id === id)) setSelected(id);
    };
    const frame = window.requestAnimationFrame(apply);
    window.addEventListener("hashchange", apply);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener("hashchange", apply); };
  }, [children]);

  const visible = children.filter(child => (Object.entries(filters) as [AxisKey, string][]).every(([axis, value]) => !value || childMatches(child, axis, value)));
  const current = children.find(child => child.id === selected) ?? children[0];
  const choose = (id: string) => { setSelected(id); window.history.replaceState(null, "", `#route-${encodeURIComponent(id)}`); };
  const setFilter = (axis: AxisKey, value: string) => {
    const next = { ...filters, [axis]: filters[axis] === value ? undefined : value };
    setFilters(next);
    const matches = children.filter(child => (Object.entries(next) as [AxisKey, string][]).every(([a, v]) => !v || childMatches(child, a, v)));
    if (matches.length && !matches.some(child => child.id === selected)) choose(matches[0].id);
  };
  const refs = (references[current.id] ?? []).filter(video => /^https:\/\//i.test(video.url));
  const collectionKind = "combo" as const;

  return <section className={styles.group} data-strategy-group={groupId} data-strategy-group-kind={kind} data-route-count={children.length}>
    {multi ? <header className={styles.head}>
      <h3>{title}</h3><span className={styles.count}>{children.length}ルート</span>
    </header> : null}
    {multi ? <div className={styles.switcher}>
      {axes.map(({ axis, values }) => <div className={styles.axis} key={axis} role="group" aria-label={AXIS_LABEL[axis]}>
        <span>{AXIS_LABEL[axis]}</span>
        {values.map(value => <button type="button" key={value} aria-pressed={filters[axis] === value} onClick={() => setFilter(axis, value)}>{value}</button>)}
      </div>)}
      <div className={styles.routes} role="radiogroup" aria-label={`${title}のルート切替`}>
        {children.map(child => {
          const hidden = !visible.includes(child);
          return <button type="button" role="radio" key={child.id} aria-checked={child.id === current.id} disabled={hidden}
            data-route-id={child.id} onClick={() => choose(child.id)}>{(() => { const tag = strategyTagFor(child.label); return tag ? <StrategyTagIcon id={tag.id} /> : null; })()}{child.label}</button>;
        })}
      </div>
    </div> : null}
    {children.map(child => <div key={child.id} id={`route-${child.id}`} hidden={child.id !== current.id} data-route-panel={child.id}>{child.node}</div>)}
    <div className={styles.foot}>
      <AddToCollectionButton kind={collectionKind} refId={current.id} label={`${title}${multi ? `（${current.label}）` : ""}`} />
    </div>
    {refs.length ? <ul className={styles.refs} aria-label="参考動画">{refs.map(video => <li key={video.id}>
      <a href={video.url} target="_blank" rel="noopener noreferrer">
        {video.thumbnailUrl ? <span className={styles.thumb} style={{ backgroundImage: `url(${video.thumbnailUrl})` }} /> : null}
        <span><strong>{video.title}</strong>{video.channel ? <small>{video.channel}</small> : null}{video.timestamp ? <small>{video.timestamp}〜</small> : null}</span>
      </a></li>)}</ul> : null}
  </section>;
}
