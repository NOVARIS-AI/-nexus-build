import type { StoreAssetRecord } from "./asset-types";

/**
 * Single source of truth for Store catalogue metadata.
 * Add/import records here (or load them from /api/store/assets later).
 * Binary files are intentionally empty until the real GLB/OBJ files are uploaded.
 */
export const storeAssetRegistry: StoreAssetRecord[] = [
  { id: "01_gold_coin", name: "Gold Coin", description: "A raised-edge gold collectible coin for RPG rewards and treasure piles.", category: "Loot & props", kind: "model3d", tags: ["CURRENCY"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Gold" },
  { id: "02_silver_coin", name: "Silver Coin", description: "A silver collectible coin with a raised inset face and metallic rim.", category: "Loot & props", kind: "model3d", tags: ["CURRENCY"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Silver" },
  { id: "03_ruby_gem", name: "Ruby Gem", description: "A faceted red gemstone for loot drops, crafting and inventory icons.", category: "Loot & props", kind: "model3d", tags: ["GEMSTONE"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Ruby" },
  { id: "04_emerald_gem", name: "Emerald Gem", description: "A vivid green faceted gemstone for treasure and crafting systems.", category: "Loot & props", kind: "model3d", tags: ["GEMSTONE"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Emerald" },
  { id: "05_sapphire_gem", name: "Sapphire Gem", description: "A blue faceted gemstone designed for collectible loot.", category: "Loot & props", kind: "model3d", tags: ["GEMSTONE"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Sapphire" },
  { id: "06_wooden_crate", name: "Wooden Crate", description: "A timber crate with reinforced corner rails for dungeon and village scenes.", category: "Loot & props", kind: "model3d", tags: ["STORAGE"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Wood" },
  { id: "07_wooden_barrel", name: "Wooden Barrel", description: "A banded wooden barrel for taverns, cellars and environment dressing.", category: "Loot & props", kind: "model3d", tags: ["STORAGE"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Wood" },
  { id: "08_treasure_chest", name: "Treasure Chest", description: "A reinforced treasure chest with gold bands and a front latch.", category: "Loot & props", kind: "model3d", tags: ["TREASURE"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Wood & gold" },
  { id: "09_health_potion", name: "Health Potion", description: "A red potion bottle with rounded body, narrow neck and cork stopper.", category: "Loot & props", kind: "model3d", tags: ["CONSUMABLE"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Red" },
  { id: "10_mana_potion", name: "Mana Potion", description: "A blue potion bottle for magic and mana inventory systems.", category: "Loot & props", kind: "model3d", tags: ["CONSUMABLE"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Blue" },
  { id: "11_stone_pillar", name: "Stone Pillar", description: "A classical stone pillar with square base and capital.", category: "Dungeon architecture", kind: "model3d", tags: ["ARCHITECTURE"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Stone" },
  { id: "12_dungeon_floor_spikes", name: "Dungeon Floor Spikes", description: "A stylised floor hazard prop with stone spikes on a metal plate.", category: "Dungeon architecture", kind: "model3d", tags: ["DUNGEON PROP"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Stone & iron" },
  { id: "13_wall_torch", name: "Wall Torch", description: "A wall-mounted wooden torch with metal bracket and a stylised flame.", category: "Dungeon architecture", kind: "model3d", tags: ["LIGHTING PROP"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Wood & fire" },
  { id: "14_gold_ingot", name: "Gold Ingot", description: "A stackable gold ingot with a stepped top surface.", category: "Loot & props", kind: "model3d", tags: ["TREASURE"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Gold" },
  { id: "15_ancient_scroll", name: "Ancient Scroll", description: "An ancient parchment scroll with wooden end rollers and markings.", category: "Loot & props", kind: "model3d", tags: ["DOCUMENT"], formats: ["GLB", "OBJ"], files: [], preview: {}, licence: "Pending publisher assignment", version: 1, published: false, displayColor: "Parchment" }
];

export function validateAssetRecord(asset: StoreAssetRecord): string[] {
  const errors: string[] = [];
  if (!asset.id.trim()) errors.push("Asset id is required.");
  if (!asset.name.trim()) errors.push("Asset name is required.");
  if (!asset.category.trim()) errors.push("Asset category is required.");
  if (!asset.formats.length) errors.push("At least one format is required.");
  if (!asset.files.length) errors.push("At least one downloadable file is required.");
  if (asset.files.some(file => !file.format || !file.url)) errors.push("Every file needs a format and URL.");
  if (!Number.isInteger(asset.version) || asset.version < 1) errors.push("Version must be a positive integer.");
  return errors;
}
