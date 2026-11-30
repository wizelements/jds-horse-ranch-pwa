import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const models = [
  "rigged-clydesdale-animated.glb",
  "rigged-tan-animated.glb",
];
for (const name of models) {
  const bytes = await readFile(new URL("../public/models/" + name, import.meta.url));
  if (bytes.length < 500_000 || bytes.length > 30_000_000 ||
      bytes.toString("ascii", 0, 4) !== "glTF" ||
      bytes.readUInt32LE(4) !== 2 ||
      bytes.readUInt32LE(8) !== bytes.length ||
      bytes.toString("ascii", 16, 20) !== "JSON") {
    throw new Error("Invalid original animated Meshy GLB: " + name);
  }
  const jsonLength = bytes.readUInt32LE(12);
  const asset = JSON.parse(bytes.toString("utf8", 20, 20 + jsonLength));
  if (!asset.skins?.length || !asset.meshes?.length) throw new Error("Rigged geometry missing: " + name);
  const clips = (asset.animations || []).map((animation) => animation.name);
  for (const required of ["Walking", "Running"]) {
    const animation = (asset.animations || []).find((item) => item.name === required);
    if (!animation?.channels?.length || !animation?.samplers?.length) {
      throw new Error("Original clip " + required + " missing from " + name);
    }
  }
  console.log(JSON.stringify({ model: name, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex"), skins: asset.skins.length, clips }));
}
