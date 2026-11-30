import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const dir = new URL("../public/models/", import.meta.url);
const origin = "https://vinish-models.pages.dev/horses/";
await mkdir(dir, { recursive: true });

async function asset(name, validate) {
  const dest = new URL(name, dir);
  let bytes;
  try {
    bytes = await readFile(dest);
    validate(bytes);
  } catch {
    const res = await fetch(origin + name, { signal: AbortSignal.timeout(45000) });
    if (!res.ok) throw new Error("Horse asset unavailable: " + name + " HTTP " + res.status);
    bytes = Buffer.from(await res.arrayBuffer());
    validate(bytes);
    await writeFile(dest, bytes);
  }
  console.log("Horse asset verified:", name, bytes.length, createHash("sha256").update(bytes).digest("hex"));
}

await asset("bay-horse.glb", bytes => {
  if (bytes.length < 100000 || bytes.length > 12000000 || bytes.toString("ascii", 0, 4) !== "glTF" || bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) throw new Error("Invalid GLB");
  const jsonLength = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString("utf8", 20, 20 + jsonLength));
  if (!doc.skins?.length || !doc.meshes?.length || !doc.animations?.some(a => /^walk$/i.test(a.name || "")) || !doc.animations?.some(a => /^idle$/i.test(a.name || ""))) throw new Error("Missing rig or required animation clips");
  console.log("Horse rig:", doc.skins.length, "skins; animations:", doc.animations.map(a=>a.name).join(", "));
});
await asset("bay-horse.webp", bytes => {
  if (bytes.length < 1000 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") throw new Error("Invalid horse poster");
});
