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
  const { camera, size, invalidate } = useThree();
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
    // With the horses resting, render only until a user-requested camera move settles.
    if (camera.position.distanceTo(desired.current) > 0.015 || Math.abs(focal.current.x - targetX) > 0.015) invalidate();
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
  const [motion, setMotion] = useState<Motion>("Still");
  const [view, setView] = useState<View>("both");
  const [angle, setAngle] = useState(22);
  const [zoom, setZoom] = useState(1);
  const [loaded, setLoaded] = useState<Record<string, string[]>>({});
  const [issue, setIssue] = useState("");
  const pointer = useRef<number | null>(null);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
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
    <main className="flex h-[100dvh] min-h-[340px] w-full flex-col overflow-hidden bg-[#344e41] text-[#f6eedf]">
      <h1 className="sr-only">JD&apos;s Horse Ranch — interactive 3D horse studio</h1>
      <div
        className="relative min-h-0 w-full flex-1 touch-none"
        aria-label="3D horse viewer. Drag left or right to rotate."
        onPointerDown={(e) => { pointer.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          if (pointer.current === null) return;
          const dx = e.clientX - pointer.current;
          pointer.current = e.clientX;
          if (Math.abs(dx) > 0.3) setAngle((a) => a - dx * 0.27);
        }}
        onPointerUp={() => { pointer.current = null; }}
        onPointerCancel={() => { pointer.current = null; }}
        onWheel={(e) => { if (!e.ctrlKey) setZoom((z) => MathUtils.clamp(z - e.deltaY * 0.001, 0.75, 1.45)); }}
      >
        {!issue && (
          <GraphicsBoundary onError={() => setIssue("The 3D model or renderer could not load.")}>
            <Canvas
              shadows
              dpr={[1, 1.3]}
              frameloop={motion === "Still" ? "demand" : "always"}
              camera={{ position: [5, 3.5, 11], fov: 39, near: 0.1, far: 100 }}
              gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
              fallback={<span className="p-4 text-sm">3D graphics are unavailable on this device.</span>}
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
        {(!ready || issue) && (
          <div role="status" className="pointer-events-none absolute left-3 top-3 rounded bg-[#10261e]/85 px-3 py-2 text-xs text-white sm:left-5 sm:top-5">
            {issue || "Loading both 3D horses…"}
          </div>
        )}
        {issue && <button type="button" onClick={() => window.location.reload()} className="absolute left-3 top-16 rounded border border-white/50 bg-[#10261e]/90 px-4 py-2 text-xs">Retry 3D</button>}
      </div>
      <nav id="studio-controls" aria-label="3D horse animation controls" className="z-10 w-full shrink-0 border-t border-[#d4bd95]/30 bg-[#142b24] px-2 py-2 pb-[max(.5rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3">
        <div className="mx-auto flex w-full max-w-[1100px] flex-col items-stretch justify-center gap-2 sm:flex-row sm:items-center sm:gap-4">
          <div className="flex w-full justify-center gap-1.5 sm:w-auto" role="group" aria-label="Animation">
            {(["Still", "Walking", "Running"] as const).map((clip) => (
              <button
                key={clip}
                type="button"
                onClick={() => setMotion(clip)}
                aria-pressed={motion === clip}
                disabled={!ready}
                className={"min-h-11 flex-1 whitespace-nowrap rounded-sm border px-3 text-xs font-semibold transition-colors disabled:opacity-45 sm:flex-none sm:px-5 " + (motion === clip ? "border-[#e9d0a7] bg-[#e9d0a7] text-[#18362a]" : "border-[#bba681]/50 text-[#f2e8d6] hover:bg-white/10")}
              >{clip === "Still" ? "Pause" : clip === "Walking" ? "Walk" : "Run"}</button>
            ))}
          </div>
          <span className="hidden h-7 w-px bg-white/20 sm:block" aria-hidden="true" />
          <div className="flex w-full justify-center gap-1.5 sm:w-auto" role="group" aria-label="Horse selection">
            {views.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => setView(choice.id)}
                aria-pressed={view === choice.id}
                className={"min-h-11 flex-1 whitespace-nowrap rounded-sm border px-2 text-xs font-semibold transition-colors sm:flex-none sm:px-4 " + (view === choice.id ? "border-[#e9d0a7] bg-[#e9d0a7] text-[#18362a]" : "border-[#bba681]/50 text-[#f2e8d6] hover:bg-white/10")}
              >{choice.id === "both" ? "Both" : choice.id === "clydesdale" ? "Clydesdale" : "Tan horse"}</button>
            ))}
          </div>
          <a href="/" aria-label="Return to JD's Horse Ranch homepage" className="hidden min-h-11 items-center whitespace-nowrap rounded-sm border border-[#bba681]/50 px-3 text-xs font-semibold text-[#f2e8d6] hover:bg-white/10 sm:inline-flex">Exit</a>
        </div>
        <p className="sr-only" role="status" aria-live="polite">{issue || (ready ? motion === "Still" ? "Both horses resting" : "Playing " + motion.toLowerCase() + " animation" : "Loading original rigged horse models")}</p>
      </nav>
    </main>
  );
}
