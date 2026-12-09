/* Minimal typings for the Lab-derived analysis core (JS is the source of truth). */
declare module "*/punish-finder.mjs" {
  export const DISTANCES: readonly string[];
  export const DISTANCE_LABEL: Record<string, string>;
  export const TIER_LABEL: Record<string, string>;
  export function listUnsafeMoves(index: any, defenderSlug: string, opts?: { minDisadvantage?: number }): any[];
  export function findPunishes(index: any, q: Record<string, unknown>, assumptions?: any): any;
  export function practiceFrom(result: any, opponent: any, controlType: string | null): any;
}
declare module "*/build-frame-index.mjs" {
  export function buildFrameIndex(canon: any, idsFile: any): any;
}
declare module "*/pressure-checker.mjs" {
  export const GAP_LABEL: Record<string, string>;
  export const OPTION_LABEL: Record<string, string>;
  export function analyzePressure(index: any, q: Record<string, unknown>): any;
}
declare module "*/oki-finder.mjs" {
  export function findOki(index: any, q: Record<string, unknown>): any;
}
declare module "*/combo-calc.mjs" {
  export function parseComboString(index: any, character: string, text: string): { steps: any[]; unresolved: any[] };
  export function calculateCombo(index: any, input: Record<string, unknown>, ruleset?: any): any;
}
declare module "*/combo-finder.mjs" {
  export function createComboFinder(product: any): { search(cards: any[], params?: Record<string, unknown>): any };
  export function toSearchSource(card: any): any;
  export function normalizeFirstStepToken(raw: unknown): { token: string; flags: string[]; changed: boolean };
}
declare module "*/frame-search-core.mjs" {
  export const PAGE_SIZE: number;
  export const MAX_COMPARE: number;
  export const BOUND_FIELDS: readonly { min: string; max: string; field: string; label: string }[];
  export function buildRows(index: any, parseFrameValue: any): any[];
  export function emptyState(): Record<string, string>;
  export function runSearch(rows: any[], state: Record<string, string>): { blocked: boolean; errors: { id: string; message: string }[]; list: any[]; unknownExcluded: number; activeBoundFields: any[] };
  export function paramsToState(params: URLSearchParams, byId: Map<string, any>): { state: Record<string, string>; compare: string[] };
  export function stateToParams(state: Record<string, string>, compare: string[]): URLSearchParams;
  export function toggleCompare(compare: string[], id: string, byId: Map<string, any>): string[];
}
declare module "*/frame-parse.mjs" {
  export function parseFrameValue(raw: unknown): any;
}

declare module "*/counterplay-schema.mjs" {
  export const SITUATIONS: string[];
  export const KINDS: string[];
  export const VERIFICATION: string[];
  export function validateEntry(entry: unknown): string[];
  export function groupByKind(entries: any[]): Record<string, any[]>;
  export function entriesFor(entries: any[], me: string, opp: string): any[];
  export const DISTANCES: string[];
  export const POSITIONS: string[];
  export function matchConditions(entry: any, want?: { distance?: string; position?: string; sa?: number; drive?: number }): "match" | "mismatch" | "unknown";
  export function applyConditions(entries: any[], want: any): Array<{ e: any; m: "match" | "unknown" }>;
  export function routeSteps(route: unknown): string[];
}
