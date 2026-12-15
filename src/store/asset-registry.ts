import type { StoreAssetRecord } from "./asset-types";

/**
 * Store content registry.
 * Add or import records here (or load them from /api/store/assets later).
 * Do not create a new page/component for each asset batch.
 */
export const storeAssetRegistry: StoreAssetRecord[] = [];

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
