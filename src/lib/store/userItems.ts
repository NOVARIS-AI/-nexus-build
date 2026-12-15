// "My items": items the creator edited or the AI invented, kept in this browser.
// Cloud sync through the asset catalogue is a later step.

import type { StoreItem } from "./types";
import { validateUserItem } from "./validate";

const KEY = "nexus.store.items.v1";

export function loadUserItems(): StoreItem[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter(validateUserItem) : [];
  } catch {
    return [];
  }
}

export function saveUserItems(items: StoreItem[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(0, 300)));
    return true;
  } catch {
    return false;
  }
}

export function upsertUserItems(current: StoreItem[], add: StoreItem[]): StoreItem[] {
  const map = new Map(current.map((i) => [i.id, i]));
  for (const item of add) map.set(item.id, { ...item, source: item.source === "starter" ? "user" : item.source });
  return [...map.values()];
}
