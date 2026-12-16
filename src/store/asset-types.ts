export type StoreAssetKind = "model3d" | "image" | "audio" | "video" | "document" | "code" | "font" | "material" | "animation" | "vfx" | "template" | "tool";

export type StoreAssetFile = {
  format: string;
  url: string;
  sizeBytes?: number;
  role?: "primary" | "preview" | "source" | "texture";
};

export type StoreAssetRecord = {
  id: string;
  name: string;
  description: string;
  category: string;
  kind: StoreAssetKind;
  tags: string[];
  formats: string[];
  files: StoreAssetFile[];
  preview?: { imageUrl?: string; modelUrl?: string; posterUrl?: string; referenceUrl?: string };
  licence: string;
  version: number;
  published: boolean;
  displayColor?: string;
};

/** Stable catalogue contract. New content is data; the Store shell and renderers stay unchanged. */
export type AssetPreviewDescriptor = Pick<StoreAssetRecord, "id" | "name" | "kind" | "files"> & {
  modelId?: string;
  src?: string;
  posterUrl?: string;
  text?: string;
  preview?: { imageUrl?: string; modelUrl?: string; posterUrl?: string; referenceUrl?: string };
};
