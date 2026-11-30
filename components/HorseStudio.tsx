"use client";

import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { AnimationMixer, Box3, Color, LoopRepeat, MathUtils, Vector3, type Mesh } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

const HORSES = [
  { id: "clydesdale", name: "The Clydesdale", file: "/models/rigged-clydesdale-animated.glb", x: -1.65 },
  { id: "tan", name: "The Tan Horse", file: "/models/rigged-tan-animated.glb", x: 1.65 },
] as const;
type Horse = (typeof HORSES)[number];
type View = Horse["id"] | "both";
type Motion = "Still" | "Walking" | "Running";

class GraphicsBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function HorseActor({ horse, motion, visible, onLoaded }: {
  horse: Horse;
  motion: Motion;
  visible: boolean;
  onLoaded: (id: Horse["id"], clips: string[]) => void;
}) {
  const gltf = useLoader(GLTFLoader, horse.file);
  const normalized = useMemo(() => {
    // Clone skeletons separately: both rigs must animate without shared bone state.
    const scene = clone(gltf.scene);
    scene.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(scene);
    const size = bounds.getSize(new Vector3());
    const scale = 2.05 / Math.max(size.y, 0.01);
    scene.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = false; }
    });
    return { scene, scale, offset: [-bounds.getCenter(new Vector3()).x * scale, -bounds.min.y * scale, -bounds.getCenter(new Vector3()).z * scale] as [number, number, number] };
  }, [gltf.scene]);
  const mixer = useMemo(() => new AnimationMixer(normalized.scene), [normalized.scene]);
  useEffect(() => {
    onLoaded(horse.id, gltf.animations.map((clip) => clip.name));
  }, [horse.id, gltf.animations, onLoaded]);
  useEffect(() => {
    mixer.stopAllAction();
    const clip = gltf.animations.find((item) => item.name.toLowerCase() === motion.toLowerCase());
    if (clip && motion !== "Still") {
      const action = mixer.clipAction(clip);
      action.reset().setLoop(LoopRepeat, Infinity).play();
      action.timeScale = 1;
    }
    return () => { mixer.stopAllAction(); };
  }, [gltf.animations, mixer, motion]);
  useFrame((_, delta) => { if (visible) mixer.update(Math.min(delta, 0.05)); });
  return (
    <group visible={visible} position={[horse.x, 0, 0]}>
      <group position={normalized.offset} scale={normalized.scale}>
        <primitive object={normalized.scene} />
      </group>
    </group>
  );
}

function StudioCamera({ view, angle, zoom }: { view: View; angle: number; zoom: number }) {
  const { camera, size } = useThree();
  const focal = useRef(new Vector3(0, 1, 0));
  const desired = useRef(new Vector3());
  useFrame((_, delta) => {
    const aspect = size.width / Math.max(size.height, 1);
    const distance = (view === "both" ? Math.max(8.9, 7.9 / Math.max(0.55, aspect)) : Math.max(6.8, 5.6 / Math.max(0.55, aspect))) / zoom;
    const targetX = view === "clydesdale" ? -1.65 : view === "tan" ? 1.65 : 0;
    const ease = 1 - Math.exp(-5 * Math.min(delta, 0.06));
    focal.current.lerp(desired.current.set(targetX, 1.03, 0), ease);
    const a = angle * Math.PI / 180;
    desired.current.set(focal.current.x + Math.sin(a) * distance, 2.65 + distance * 0.075, Math.cos(a) * distance);
    camera.position.lerp(desired.current, ease);
    camera.lookAt(focal.current);
  });
  return null;
}

function PastureStage() {
  return (
    <>
      <color attach="background" args={["#344e41"]} />
      <fog attach="fog" args={["#344e41", 15, 34]} />
      <hemisphereLight args={["#fff3d8", "#375744", 2.2]} />
      <ambientLight intensity={0.55} />
      <directionalLight castShadow position={[5, 9, 7]} color="#ffebc6" intensity={3.0} shadow-mapSize={[1024, 1024]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} shadow-normalBias={0.045} />
      <directionalLight position={[-5, 3, -5]} color="#b7d8cf" intensity={1.2} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow>
        <circleGeometry args={[8, 96]} />
        <meshStandardMaterial color="#6b8060" roughness={0.99} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.09, 0]}>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#344e41" roughness={1} />
      </mesh>
      {[-6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6].map((x, i) => (
        <group key={i}>
          <mesh position={[x, 0.5, -4.8]} castShadow>
            <boxGeometry args={[0.11, 1, 0.11]} />
            <meshStandardMaterial color="#b6a07d" roughness={0.9} />
          </mesh>
          {i < 8 && [0.35, 0.72].map((y) => (
            <mesh key={y} position={[x + 0.75, y, -4.8]}>
              <boxGeometry args={[1.5, 0.07, 0.065]} />
              <meshStandardMaterial color="#b6a07d" roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

export default function HorseStudio() {
  const [motion, setMotion] = useState<Motion>("Walking");
  const [view, setView] = useState<View>("both");
  const [angle, setAngle] = useState(22);
  const [zoom, setZoom] = useState(1);
  const [loaded, setLoaded] = useState<Record<string, string[]>>({});
  const [issue, setIssue] = useState("");
  const pointer = useRef<number | null>(null);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    if (query.matches) setMotion("Still");
  }, []);
  const onLoaded = useCallback((id: Horse["id"], clips: string[]) => {
    setLoaded((current) => current[id]?.join("|") === clips.join("|") ? current : { ...current, [id]: clips });
  }, []);
  const ready = HORSES.every((horse) => loaded[horse.id]?.includes("Walking") && loaded[horse.id]?.includes("Running"));
  const views: { id: View; label: string }[] = [
    { id: "both", label: "Compare both" },
    { id: "clydesdale", label: "Clydesdale" },
    { id: "tan", label: "Tan horse" },
  ];
  return (
    <main className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-[#1a3229] text-[#f6eedf]">
      <a href="#studio-controls" className="skip-link">Skip to animation controls</a>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_50%_20%,transparent_25%,rgba(11,28,22,.52)_100%)]" />
      <div
        className="absolute inset-0 touch-none"
        aria-label="Interactive 3D view. Swipe horizontally to rotate the horses."
        onPointerDown={(e) => { pointer.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          if (pointer.current === null) return;
          const difference = e.clientX - pointer.current;
          pointer.current = e.clientX;
          if (Math.abs(difference) > 0.3) setAngle((a) => a - difference * 0.27);
        }}
        onPointerUp={() => { pointer.current = null; }}
        onPointerCancel={() => { pointer.current = null; }}
        onWheel={(e) => { if (e.ctrlKey) return; setZoom((z) => MathUtils.clamp(z - e.deltaY * 0.001, 0.75, 1.45)); }}
      >
        {!issue && (
          <GraphicsBoundary onError={() => setIssue("The WebGL view or an animated model could not load.")}>
            <Canvas
              shadows
              dpr={[1, 1.5]}
              camera={{ position: [5, 3.5, 11], fov: 39, near: 0.1, far: 100 }}
              gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
              fallback={<div className="p-8">3D graphics are unavailable on this device.</div>}
              onCreated={({ gl, scene }) => {
                scene.background = new Color("#344e41");
                gl.domElement.addEventListener("webglcontextlost", (event) => {
                  event.preventDefault();
                  setIssue("The graphics context was lost.");
                }, { once: true });
              }}
            >
              <StudioCamera view={view} angle={angle} zoom={zoom} />
              <PastureStage />
              <Suspense fallback={null}>
                {HORSES.map((horse) => (
                  <HorseActor key={horse.id} horse={horse} motion={motion} visible={view === "both" || view === horse.id} onLoaded={onLoaded} />
                ))}
              </Suspense>
            </Canvas>
          </GraphicsBoundary>
        )}
      </div>
      <header className="pointer-events-none relative z-20 mx-auto flex w-full max-w-[1500px] items-start justify-between gap-5 px-5 pb-2 pt-7 sm:px-10 sm:pt-10">
        <div>
          <a href="/" className="pointer-events-auto inline-flex min-h-11 items-center gap-3 text-[11px] font-bold uppercase tracking-[.2em] text-[#f2d4a7] hover:text-white">← JD&apos;s Horse Ranch</a>
          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[.32em] text-[#e5c899]">The equestrian collection · 3D motion study</p>
          <h1 className="font-editorial mt-3 text-[clamp(2.3rem,5.8vw,5.5rem)] leading-[.97] tracking-[-.05em]">Horses in <em className="text-[#ebc99b]">motion.</em></h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-[#e4e9dc]">Two original rigged horses. Their real walking and running animations, side by side.</p>
        </div>
        <div className="hidden border-l border-[#dfcba9]/60 pl-5 text-right sm:block">
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#dfcba9]">JD&apos;s Horse Ranch</p>
          <p className="mt-2 font-editorial text-lg">Fairburn, Georgia</p>
          <p className="mt-2 text-[11px] text-[#e4e9dc]">Animation study · Development preview</p>
        </div>
      </header>
      <div className="pointer-events-none relative z-20 mx-auto flex w-full max-w-[1500px] flex-1 flex-col justify-center px-5 sm:px-10">
        {(!ready || issue) && (
          <div role="status" className="pointer-events-auto mx-auto max-w-sm border border-[#e5ccaa]/50 bg-[#163027]/90 p-6 text-center shadow-xl">
            <p className="text-[11px] font-bold uppercase tracking-[.18em] text-[#e9cd9f]">{issue ? "3D view needs attention" : "Loading original animated horses"}</p>
            <p className="mt-3 text-sm leading-6 text-[#f5eedf]">{issue || "Preparing both rigged horses and their animation clips."}</p>
            {issue && <button type="button" className="mt-4 border border-[#e9cd9f] px-5 py-3 text-xs font-bold uppercase tracking-widest" onClick={() => window.location.reload()}>Retry 3D</button>}
          </div>
        )}
      </div>
      <section id="studio-controls" aria-label="Horse animation and view controls" className="relative z-20 mt-auto w-full border-t border-[#e4cfa4]/35 bg-[#142b24]/95 px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-5 shadow-[0_-30px_65px_rgba(8,19,15,.42)] sm:px-10">
        <div className="mx-auto flex max-w-[1450px] flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#d9bb8b]">01 · Movement</p>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Play an original animation">
              {(["Still", "Walking", "Running"] as const).map((clip) => (
                <button
                  key={clip}
                  type="button"
                  onClick={() => setMotion(clip)}
                  aria-pressed={motion === clip}
                  disabled={!ready}
                  className={"min-h-12 border px-5 text-[11px] font-bold uppercase tracking-[.11em] transition-colors disabled:opacity-45 " + (motion === clip ? "border-[#e9d0a7] bg-[#e9d0a7] text-[#18362a]" : "border-[#bba681]/60 text-[#f2e8d6] hover:bg-white/10")}
                >{clip === "Still" ? "Still · Rest pose" : clip === "Walking" ? "▶ Walk" : "▶ Run"}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#d9bb8b]">02 · Compare</p>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Choose which horses to see">
              {views.map((choice) => (
                <button key={choice.id} type="button" onClick={() => setView(choice.id)} aria-pressed={view === choice.id} className={"min-h-12 border px-4 text-[11px] font-bold uppercase tracking-[.1em] transition-colors " + (view === choice.id ? "border-[#e9d0a7] bg-[#e9d0a7] text-[#18362a]" : "border-[#bba681]/60 text-[#f2e8d6] hover:bg-white/10")}>{choice.label}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#d9bb8b]">03 · Inspect</p>
            <div className="mt-3 flex gap-2" role="group" aria-label="Adjust the camera">
              <button aria-label="Rotate left" onClick={() => setAngle((a) => a - 25)} className="min-h-12 min-w-12 border border-[#bba681]/60 text-xl" type="button">↶</button>
              <button aria-label="Rotate right" onClick={() => setAngle((a) => a + 25)} className="min-h-12 min-w-12 border border-[#bba681]/60 text-xl" type="button">↷</button>
              <button aria-label="Zoom in" onClick={() => setZoom((z) => MathUtils.clamp(z + 0.12, 0.75, 1.45))} className="min-h-12 min-w-12 border border-[#bba681]/60 text-xl" type="button">+</button>
              <button aria-label="Zoom out" onClick={() => setZoom((z) => MathUtils.clamp(z - 0.12, 0.75, 1.45))} className="min-h-12 min-w-12 border border-[#bba681]/60 text-xl" type="button">−</button>
              <button onClick={() => { setAngle(22); setZoom(1); setView("both"); }} className="min-h-12 border border-[#bba681]/60 px-4 text-[11px] font-bold uppercase tracking-widest" type="button">Reset</button>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-5 flex max-w-[1450px] flex-wrap justify-between gap-x-6 gap-y-2 border-t border-[#bba681]/20 pt-3 text-[11px] leading-5 text-[#d4decf]">
          <p role="status" aria-live="polite">{issue ? "Graphics unavailable" : ready ? "Both rigged models loaded · Walking and Running verified" : "Loading rigged models…"}</p>
          <p>{reduced && motion === "Still" ? "Reduced motion respected. Choose Walk or Run to play." : motion === "Still" ? "Still shows the resting pose; no idle clip supplied." : "Playing original " + motion.toLowerCase() + " clips."} Swipe the scene to orbit.</p>
        </div>
      </section>
    </main>
  );
}
