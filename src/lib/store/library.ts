import { buildStarterLibrary } from "./generators.ts";
import type { StoreCategory, StoreItem } from "./types.ts";

let cache: StoreItem[] | null = null;
export function starterLibrary(): StoreItem[] {
  return (cache ??= buildStarterLibrary());
}

const STOP = new Set(["a", "an", "the", "with", "and", "of", "for", "in", "on", "to", "some", "lots", "my", "game", "make", "create", "build", "want", "that", "has", "have", "it", "is", "are", "i", "me", "where", "can", "near", "around", "full", "filled"]);

// Light synonym help so plain-language searches find the right items.
const SYNONYMS: Record<string, string[]> = {
  street: ["road"], roads: ["road"], car: ["vehicle", "sedan"], cars: ["vehicle", "sedan"], bus: ["danfo"], taxi: ["cab"],
  people: ["character", "person"], person: ["character", "human"], npc: ["character"], npcs: ["character"], human: ["character", "person"],
  monster: ["creature", "enemy"], monsters: ["creature", "enemy"], enemy: ["creature", "monster"], enemies: ["creature", "monster"],
  house: ["home", "building"], houses: ["home", "building"], home: ["house"], store: ["shop"], shop: ["store", "market"], market: ["stall", "shop"],
  tree: ["vegetation"], plant: ["vegetation", "tree"], money: ["coin", "gold"], treasure: ["chest", "gold", "gem"], pickup: ["collectible"],
  weapon: ["sword", "axe"], light: ["lamp", "torch"], castle: ["fortress", "keep"], city: ["building", "road"], village: ["hut", "cottage"],
  pet: ["dog", "cat"], farm: ["barn", "cow", "hay"], river: ["water"], ocean: ["water"], sea: ["water"], win: ["goal"], finish: ["goal"], exit: ["goal"],
};

export const tokenize = (text: string): string[] =>
  text.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((t) => t && !STOP.has(t)).map(stem);
const stem = (w: string) => (w.length > 3 && w.endsWith("ies") ? w.slice(0, -3) + "y" : w.length > 3 && w.endsWith("es") && /(ch|sh|ss|x|z)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

function score(item: StoreItem, tokens: string[]): number {
  const nameWords = tokenize(item.name), tags = item.tags.map(stem), desc = item.description.toLowerCase();
  let total = 0;
  const hit = (t: string, weight: number) => {
    let s = 0;
    if (nameWords.includes(t)) s = Math.max(s, 4);
    else if (nameWords.some((w) => w.startsWith(t) && t.length > 2)) s = Math.max(s, 2.5);
    if (tags.includes(t)) s = Math.max(s, 3);
    else if (tags.some((g) => g.startsWith(t) && t.length > 2)) s = Math.max(s, 1.5);
    if (item.category === t) s = Math.max(s, 3);
    if (s === 0 && t.length > 3 && desc.includes(t)) s = 1;
    return s * weight;
  };
  for (const t of tokens) {
    let best = hit(t, 1);
    for (const syn of SYNONYMS[t] ?? []) best = Math.max(best, hit(stem(syn), 0.6));
    total += best;
  }
  return total;
}

export type SearchOptions = { category?: StoreCategory | "all"; limit?: number };

// Ranked search. With no query it returns the category (or everything) in library order.
export function searchStore(items: StoreItem[], query: string, opts: SearchOptions = {}): StoreItem[] {
  const pool = opts.category && opts.category !== "all" ? items.filter((i) => i.category === opts.category) : items;
  const tokens = tokenize(query);
  let out: StoreItem[];
  if (!tokens.length) out = pool;
  else {
    out = pool
      .map((item) => ({ item, s: score(item, tokens) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.item.name.length - b.item.name.length)
      .map((x) => x.item);
  }
  return opts.limit ? out.slice(0, opts.limit) : out;
}

export function bestMatch(items: StoreItem[], query: string, category?: StoreCategory): { item: StoreItem; score: number } | null {
  const tokens = tokenize(query);
  if (!tokens.length) return null;
  let best: { item: StoreItem; score: number } | null = null;
  for (const item of items) {
    if (category && item.category !== category) continue;
    const s = score(item, tokens);
    if (s > 0 && (!best || s > best.score || (s === best.score && item.name.length < best.item.name.length))) best = { item, score: s };
  }
  return best;
}

export function categoryCounts(items: StoreItem[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of items) out[i.category] = (out[i.category] ?? 0) + 1;
  return out;
}
