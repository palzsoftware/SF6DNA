// Read-only numerical adapter for the D search candidate. Inject E's original parseFrameValue.
export function classifyFrameSearchValue(field, raw, parseFrameValue) {
  if (typeof raw !== "string" && typeof raw !== "number") return { raw, kind: "unknown" };
  const text = String(raw).trim();
  if (field === "active") {
    // Duration can be derived only from a single explicit inclusive active interval.
    const interval = /^([0-9]+)\s*[-－–]\s*([0-9]+)$/.exec(text.normalize("NFKC"));
    if (interval) {
      const first = Number(interval[1]);
      const last = Number(interval[2]);
      if (Number.isSafeInteger(first) && Number.isSafeInteger(last) && first > 0 && last >= first) {
        const duration = last - first + 1;
        return { raw, kind: "exact", min: duration, max: duration };
      }
      return { raw, kind: "unknown" };
    }
  }
  const parsed = parseFrameValue(text);
  if (!parsed.ok || parsed.note || !Number.isSafeInteger(parsed.min) || !Number.isSafeInteger(parsed.max)) {
    return { raw, kind: "unknown" };
  }
  // A labelled active timing range cannot be interpreted as a range of durations.
  if (field === "active" && parsed.range) return { raw, kind: "unknown" };
  return { raw, kind: parsed.range ? "range" : "exact", min: parsed.min, max: parsed.max };
}

export function matchesFrameSearchBounds(value, minimum, maximum) {
  if (minimum === undefined && maximum === undefined) return true;
  return value.kind !== "unknown"
    && (minimum === undefined || value.min >= minimum)
    && (maximum === undefined || value.max <= maximum);
}

export function compareFrameSearchValues(a, b, direction = "asc") {
  if (a.kind === "unknown" || b.kind === "unknown") return Number(a.kind === "unknown") - Number(b.kind === "unknown");
  const result = a.min - b.min || a.max - b.max;
  return direction === "desc" ? -result : result;
}

export function eligibleComparisonIds(requestedIds, knownIds) {
  const distinct = new Set();
  for (const id of requestedIds) {
    if (knownIds.has(id)) distinct.add(id);
    if (distinct.size === 4) break;
  }
  return [...distinct];
}
