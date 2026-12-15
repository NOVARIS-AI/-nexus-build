-- Permanent Store metadata, public file manifest and account-owned My Library.
ALTER TABLE asset_catalogue ADD COLUMN category TEXT NOT NULL DEFAULT 'Uncategorized';
ALTER TABLE asset_catalogue ADD COLUMN kind TEXT NOT NULL DEFAULT 'model3d';
ALTER TABLE asset_catalogue ADD COLUMN formats_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE asset_catalogue ADD COLUMN display_color TEXT NOT NULL DEFAULT '';
ALTER TABLE asset_catalogue ADD COLUMN published INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS store_asset_files (
  asset_id TEXT NOT NULL,
  format TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  role TEXT NOT NULL DEFAULT 'primary',
  PRIMARY KEY (asset_id, format),
  FOREIGN KEY (asset_id) REFERENCES asset_catalogue(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_store_asset_files_asset ON store_asset_files(asset_id);

CREATE TABLE IF NOT EXISTS store_library_items (
  owner_id TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  added_at TEXT NOT NULL,
  PRIMARY KEY (owner_id, asset_id),
  FOREIGN KEY (asset_id) REFERENCES asset_catalogue(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_store_library_owner_added ON store_library_items(owner_id, added_at DESC);

INSERT OR IGNORE INTO asset_catalogue
(id,owner_id,name,asset_type,prompt,prompt_key,mime_type,size_bytes,source,model,license,tags_json,created_at,updated_at,category,kind,formats_json,display_color,published)
VALUES
('01_gold_coin','legacy-shared','Gold Coin','3D Model','A raised-edge gold collectible coin for RPG rewards and treasure piles.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["CURRENCY","RPG","LOOT"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Gold',1),
('02_silver_coin','legacy-shared','Silver Coin','3D Model','A silver collectible coin with a raised inset face and metallic rim.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["CURRENCY","RPG","LOOT"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Silver',1),
('03_ruby_gem','legacy-shared','Ruby Gem','3D Model','A faceted red gemstone for loot drops, crafting and inventory icons.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["GEMSTONE","RPG","LOOT"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Ruby',1),
('04_emerald_gem','legacy-shared','Emerald Gem','3D Model','A vivid green faceted gemstone for treasure and crafting systems.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["GEMSTONE","RPG","LOOT"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Emerald',1),
('05_sapphire_gem','legacy-shared','Sapphire Gem','3D Model','A blue faceted gemstone designed for collectible loot.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["GEMSTONE","RPG","LOOT"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Sapphire',1),
('06_wooden_crate','legacy-shared','Wooden Crate','3D Model','A timber crate with reinforced corner rails for dungeon and village scenes.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["STORAGE","RPG","PROP"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Wood',1),
('07_wooden_barrel','legacy-shared','Wooden Barrel','3D Model','A banded wooden barrel for taverns, cellars and environment dressing.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["STORAGE","RPG","PROP"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Wood',1),
('08_treasure_chest','legacy-shared','Treasure Chest','3D Model','A reinforced treasure chest with gold bands and a front latch.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["TREASURE","RPG","PROP"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Wood & gold',1),
('09_health_potion','legacy-shared','Health Potion','3D Model','A red potion bottle with rounded body, narrow neck and cork stopper.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["CONSUMABLE","RPG","POTION"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Red',1),
('10_mana_potion','legacy-shared','Mana Potion','3D Model','A blue potion bottle for magic and mana inventory systems.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["CONSUMABLE","RPG","POTION"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Blue',1),
('11_stone_pillar','legacy-shared','Stone Pillar','3D Model','A classical stone pillar with square base and capital.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["ARCHITECTURE","DUNGEON","PROP"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Dungeon architecture','model3d','["GLB","OBJ"]','Stone',1),
('12_dungeon_floor_spikes','legacy-shared','Dungeon Floor Spikes','3D Model','A stylised floor hazard prop with stone spikes on a metal plate.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["DUNGEON","HAZARD","PROP"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Dungeon architecture','model3d','["GLB","OBJ"]','Stone & iron',1),
('13_wall_torch','legacy-shared','Wall Torch','3D Model','A wall-mounted wooden torch with metal bracket and a stylised flame.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["LIGHTING","DUNGEON","PROP"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Dungeon architecture','model3d','["GLB","OBJ"]','Wood & fire',1),
('14_gold_ingot','legacy-shared','Gold Ingot','3D Model','A stackable gold ingot with a stepped top surface.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["TREASURE","RPG","LOOT"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Gold',1),
('15_ancient_scroll','legacy-shared','Ancient Scroll','3D Model','An ancient parchment scroll with wooden end rollers and markings.','rpg-loot','model/gltf-binary',0,'imported','NEXUS Batch 01','Pending publisher assignment','["DOCUMENT","DUNGEON","PROP"]','2026-12-15T00:00:00.000Z','2026-12-15T00:00:00.000Z','Loot & props','model3d','["GLB","OBJ"]','Parchment',1);

INSERT OR IGNORE INTO store_asset_files (asset_id,format,storage_key,mime_type,role)
SELECT id,'GLB','store/batch-01/'||id||'.glb','model/gltf-binary','primary'
FROM asset_catalogue WHERE owner_id='legacy-shared' AND prompt_key='rpg-loot';
INSERT OR IGNORE INTO store_asset_files (asset_id,format,storage_key,mime_type,role)
SELECT id,'OBJ','store/batch-01/'||id||'.obj','text/plain','source'
FROM asset_catalogue WHERE owner_id='legacy-shared' AND prompt_key='rpg-loot';
