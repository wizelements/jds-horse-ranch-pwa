"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { AnimationMixer, Box3, Vector3, type AnimationClip, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

type HorseId = "clydesdale" | "tan";
type Model = { scene: Object3D; animations: AnimationClip[]; isAnimatedFile: boolean };
const horses = {
  clydesdale: {
    label: "The Clydesdale",
    animated: "/models/Meshy_AI_rigged_clydesdale_horse_20261130_animated_All_animation.glb",
    still: "/models/low_poly_clydesdale_h.glb",
  },
  tan: {
    label: "The tan horse",
    animated: "/models/Meshy_AI_rigged_tan_horse_20261130_animated_All_animation.glb",
    still: "/models/low_poly_tan_horse.glb",
  },
} as const;

function clipLabel(clip: AnimationClip, index: number) {
  const name = clip.name.replace(/[_-]+/g, " ").trim();
  return name && !/^animation\s*\d*$/i.test(name) ? name : `Motion ${index + 1}`;
}

function HorseModel({ horse, clip, playing, speed, onLoaded }: {
  horse: HorseId;
  clip: number;
  playing: boolean;
  speed: number;
  onLoaded: (model: Model) => void;
}) {
  const source = horses[horse];
  const still = useLoader(GLTFLoader, source.still);
  const [animated, setAnimated] = useState<{ scene: Object3D; animations: AnimationClip[] } | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    let active = true;
    setAnimated(null);
    setChecked(false);
    new GLTFLoader().load(
      source.animated,
      (result) => { if (active) { setAnimated(result); setChecked(true); } },
      undefined,
      () => { if (active) setChecked(true); },
    );
    return () => { active = false; };
  }, [source.animated]);
  const model = useMemo<Model>(() => ({
    scene: clone(animated?.scene ?? still.scene),
    animations: animated?.animations ?? [],
    isAnimatedFile: !!animated,
  }), [animated, still]);
  const mixer = useMemo(() => new AnimationMixer(model.scene), [model.scene]);
  const fitting = useMemo(() => {
    model.scene.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model.scene);
    const center = box.getCenter(new Vector3());
    const factor = 2.4 / Math.max(box.getSize(new Vector3()).y, 0.01);
    return { factor, offset: [-center.x * factor, -box.min.y * factor, -center.z * factor] as [number, number, number] };
  }, [model.scene]);
  useEffect(() => { if (checked) onLoaded(model); }, [checked, model, onLoaded]);
  useEffect(() => {
    mixer.stopAllAction();
    const selected = model.animations[clip];
    if (!selected) return;
    const action = mixer.clipAction(selected);
    action.reset().play();
    action.paused = !playing;
    action.timeScale = speed;
    return () => { action.stop(); };
  }, [mixer, model.animations, clip, playing, speed]);
  useFrame((_, delta) => mixer.update(Math.min(delta, 0.06)));
  return <group position={fitting.offset} scale={fitting.factor}><primitive object={model.scene} /></group>;
}

export default function HorseGallery() {
  const [horse, setHorse] = useState<HorseId>("clydesdale");
  const [model, setModel] = useState<Model | null>(null);
  const [clip, setClip] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => { setReducedMotion(query.matches); setPlaying(!query.matches); };
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  const onLoaded = useCallback((value: Model) => setModel(value), []);
  const chooseHorse = (value: HorseId) => {
    setHorse(value); setModel(null); setClip(0); setPlaying(!reducedMotion);
  };
  const clips = model?.animations ?? [];
  const playable = !!model?.isAnimatedFile && clips.length > 0;
  const cycle = (delta: number) => setClip((current) => (current + delta + clips.length) % clips.length);
  return <section className="flex min-h-[calc(100svh-5rem)] flex-col bg-[#102820] text-[#f7f0e2]" aria-label="Explore the horses">
    <header className="bg-[#102820] px-6 py-7 text-center sm:px-10">
      <p className="text-sm font-bold uppercase tracking-[.2em] text-[#e7c99c]">JD&apos;s Horse Ranch · Interactive horses</p>
      <h1 className="font-editorial mt-3 text-[clamp(2.4rem,5vw,5rem)] leading-none">Meet the horses in motion.</h1>
    </header>
    <div className="relative min-h-[390px] flex-1 bg-[#5d7868]" aria-label={`3D view of ${horses[horse].label}`}>
      <Canvas key={horse} dpr={[1, 1.5]} camera={{ position: [4, 2.8, 6.8], fov: 38 }} gl={{ antialias: true }} fallback={<p>3D graphics are unavailable on this device.</p>}>
        <color attach="background" args={["#5d7868"]} />
        <hemisphereLight args={["#fff4de", "#435b43", 2.3]} />
        <directionalLight position={[4, 8, 5]} intensity={3} />
        <Suspense fallback={null}>
          <HorseModel horse={horse} clip={clip} playing={playing} speed={speed} onLoaded={onLoaded} />
        </Suspense>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]}>
          <circleGeometry args={[20, 64]} /><meshStandardMaterial color="#667e65" roughness={1} />
        </mesh>
      </Canvas>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#102820] to-transparent px-6 pb-5 pt-20 text-center">
        <p className="font-editorial text-3xl sm:text-4xl">{horses[horse].label}</p>
        <p role="status" className="mt-2 text-sm text-[#e2ebdc]">
          {!model ? "Preparing the horse model…" : playable ? `${clips.length} original animation ${clips.length === 1 ? "clip" : "clips"} available` : "Original 3D model shown; animated file still needed."}
        </p>
      </div>
    </div>
    <div className="border-t border-[#c4aa82]/30 bg-[#112d24] px-5 py-6 sm:px-10">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-5">
        <div className="flex flex-wrap justify-center gap-2" aria-label="Choose a horse">
          {(Object.keys(horses) as HorseId[]).map((id) => <button key={id} type="button" aria-pressed={horse === id} onClick={() => chooseHorse(id)} className={`min-h-12 rounded-full border px-5 text-sm font-semibold ${horse === id ? "border-[#ead8b8] bg-[#ead8b8] text-[#173529]" : "border-[#bba983] text-[#f7f0e2]"}`}>{horses[id].label}</button>)}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3" aria-label="Animation controls">
          <button type="button" disabled={!playable} onClick={() => cycle(-1)} aria-label="Previous animation" className="min-h-12 rounded-full border border-[#bba983] px-5 text-sm disabled:opacity-40">Previous</button>
          <span aria-live="polite" className="min-w-40 text-center text-base font-semibold">{playable ? clipLabel(clips[clip], clip) : "No animation loaded"}</span>
          <button type="button" disabled={!playable} onClick={() => cycle(1)} aria-label="Next animation" className="min-h-12 rounded-full border border-[#bba983] px-5 text-sm disabled:opacity-40">Next</button>
          <button type="button" disabled={!playable} onClick={() => setPlaying(!playing)} className="min-h-12 rounded-full border border-[#bba983] px-5 text-sm disabled:opacity-40">{playing ? "Pause" : "Play"}</button>
          <button type="button" disabled={!playable} onClick={() => setSpeed(speed === 1 ? 0.65 : 1)} className="min-h-12 rounded-full border border-[#bba983] px-5 text-sm disabled:opacity-40">Speed {speed === 1 ? "1×" : "0.65×"}</button>
        </div>
        {playable && clips.length > 1 && <div className="flex flex-wrap justify-center gap-2" aria-label="Choose an animation">{clips.map((item, index) => <button type="button" key={`${item.name}-${index}`} aria-pressed={index === clip} onClick={() => setClip(index)} className={`min-h-11 rounded-full px-4 text-sm ${index === clip ? "bg-[#d9be93] text-[#102820]" : "border border-[#bba983]"}`}>{clipLabel(item, index)}</button>)}</div>}
        <p className="max-w-2xl text-center text-sm leading-6 text-[#d7e1d4]">Digital models are for exploring. For a real ride, call JD at <a href="tel:+14049812361" className="underline underline-offset-4">(404) 981-2361</a>.</p>
      </div>
    </div>
  </section>;
}
