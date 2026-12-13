import { exportGodotProject } from "./godotExport";
import { createZip } from "./zip";
import type { NexusSceneDocument } from "./sceneDocument";

export function downloadBytes(filename: string, bytes: Uint8Array, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadGodotProject(doc: NexusSceneDocument) {
  const name = doc.title.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "nexus-game";
  downloadBytes(name + "-godot.zip", createZip(exportGodotProject(doc)), "application/zip");
}
