// Node's filesystem API writes one file at a time. The pipeline and screening room share one serialization.
import { writeFile } from "node:fs/promises";

export async function writeCollectionManifest(manifest) {
  const json = JSON.stringify(manifest, null, 2) + "\n";
  await writeFile("manifest.json", json);
  await writeFile("public/data/manifest.json", json);
}
