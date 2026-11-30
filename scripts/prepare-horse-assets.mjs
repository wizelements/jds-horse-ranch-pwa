import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

// These are Evan's two original models from the Nov 29 "Re: horse" email.
// Never download a substitute or silently ship an unrelated horse.
const models = [
  "low_poly_clydesdale_h.glb",
  "low_poly_tan_horse.glb",
];
for (const name of models) {
  const path = new URL("../public/models/" + name, import.meta.url);
  let bytes;
  try {
    bytes = await readFile(path);
  } catch {
    throw new Error(
      "Evan's Meshy model is missing: public/models/" + name +
      ". Obtain the ORIGINAL GLB attachment before building this branch."
    );
  }
  if (bytes.length < 500_000 || bytes.length > 30_000_000 ||
      bytes.toString("ascii", 0, 4) !== "glTF" ||
      bytes.readUInt32LE(4) !== 2 ||
      bytes.readUInt32LE(8) !== bytes.length) {
    throw new Error("Invalid GLB for Evan model: " + name);
  }
  const chunkLength = bytes.readUInt32LE(12);
  const chunkType = bytes.toString("ascii", 16, 20);
  if (chunkType !== "JSON" || chunkLength < 20 || chunkLength > bytes.length - 20) {
    throw new Error("Invalid GLB JSON chunk: " + name);
  }
  const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + chunkLength));
  if (!gltf.materials?.length || !gltf.images?.length) {
    throw new Error("Original textured Meshy model required: " + name);
  }
  if (!gltf.meshes?.length || !gltf.nodes?.length || !gltf.scenes?.length) {
    throw new Error("Horse model lacks renderable geometry: " + name);
  }
  // Animations are optional; don't fabricate gait clips if the originals are static.
  console.log(JSON.stringify({
    model: name,
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    meshes: gltf.meshes.length,
    animations: (gltf.animations ?? []).map(a => a.name ?? "unnamed"),
  }));
}
