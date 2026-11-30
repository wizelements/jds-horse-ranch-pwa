"use client";

import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type MutableRefObject } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { AnimationMixer, Box3, MathUtils, LoopRepeat, Vector3, type Group, type Mesh } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

const HORSES = [
  { id: "clydesdale", label: "Clydesdale", file: "/models/rigged-clydesdale-animated.glb", homeX: -1.65 },
  { id: "tan", label: "Tan horse", file: "/models/rigged-tan-animated.glb", homeX: 1.65 },
] as const;
const BARNS = [
  { id: "lessons", index: "01", title: "Riding lessons", heading: "Begin your riding journey.", detail: "Build confidence in the saddle. Learn about riding lessons and ask JD which experience is right for you.", href: "/horseback-riding-lessons-fairburn-ga", x: -6.2, z: -9.1, wall: "#a8714f", roof: "#483f39" },
  { id: "trails", index: "02", title: "Guided trail rides", heading: "Discover the scenic route.", detail: "Explore guided horseback rides near Atlanta. Talk with JD about your group and the current trail-ride options.", href: "/guided-horseback-trail-rides-fairburn-ga", x: 0, z: -11.4, wall: "#8b6952", roof: "#454947" },
  { id: "events", index: "03", title: "Special occasions", heading: "Make the moment memorable.", detail: "Learn about special events and celebrations at JD's Horse Ranch. JD can help discuss what's possible for your occasion.", href: "/horseback-riding-special-events-fairburn-ga", x: 6.2, z: -9.1, wall: "#976248", roof: "#4b443c" },
] as const;
type Barn = (typeof BARNS)[number];
type BarnId = Barn["id"];
type HorseId = (typeof HORSES)[number]["id"];
type Motion = "Still" | "Walking" | "Running";
type Journey = "home" | "going" | "inside" | "returning";
const HOME_Z = 2.6;

class SceneError extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function BarnBuilding({ barn, active, onVisit }: { barn: Barn; active: boolean; onVisit: () => void }) {
  // Architectural wayfinding models, not claims that these are photographs or exact ranch buildings.
  return (
    <group position={[barn.x, 0, barn.z]} onClick={(event) => { event.stopPropagation(); onVisit(); }}>
      <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.25, 2.9, 2.8]} />
        <meshStandardMaterial color={barn.wall} roughness={0.92} />
      </mesh>
      <mesh position={[0, 1.22, 1.426]}>
        <boxGeometry args={[1.65, 2.44, 0.07]} />
        <meshStandardMaterial color="#252d27" roughness={1} />
      </mesh>
      {!active ? (
        <mesh position={[0, 1.15, 1.48]} castShadow>
          <boxGeometry args={[1.54, 2.24, 0.09]} />
          <meshStandardMaterial color="#604833" roughness={0.95} />
        </mesh>
      ) : (
        <>
          <mesh position={[-0.77, 1.15, 1.5]} rotation={[0, 0.98, 0]}>
            <boxGeometry args={[0.08, 2.2, 0.78]} />
            <meshStandardMaterial color="#604833" />
          </mesh>
          <mesh position={[0.77, 1.15, 1.5]} rotation={[0, -0.98, 0]}>
            <boxGeometry args={[0.08, 2.2, 0.78]} />
            <meshStandardMaterial color="#604833" />
          </mesh>
        </>
      )}
      <mesh position={[-0.91, 3.3, 0]} rotation={[0, 0, 0.50]} castShadow>
        <boxGeometry args={[2.08, 0.17, 3.38]} />
        <meshStandardMaterial color={barn.roof} metalness={0.12} roughness={0.83} />
      </mesh>
      <mesh position={[0.91, 3.3, 0]} rotation={[0, 0, -0.50]} castShadow>
        <boxGeometry args={[2.08, 0.17, 3.38]} />
        <meshStandardMaterial color={barn.roof} metalness={0.12} roughness={0.83} />
      </mesh>
      <mesh position={[-1.06, 1.62, 1.5]}>
        <boxGeometry args={[0.33, 0.53, 0.10]} />
        <meshStandardMaterial color="#e5d1a7" emissive="#a58652" emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[1.06, 1.62, 1.5]}>
        <boxGeometry args={[0.33, 0.53, 0.10]} />
        <meshStandardMaterial color="#e5d1a7" emissive="#a58652" emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[0, 0.035, 2.55]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.6, 2.2]} />
        <meshStandardMaterial color="#aa977b" roughness={1} />
      </mesh>
      <mesh position={[0, 0.02, 1.83]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.05, 1.13, 48]} />
        <meshBasicMaterial color={active ? "#f4dfae" : "#c8ad7e"} transparent opacity={active ? 0.95 : 0.48} />
      </mesh>
      <mesh position={[0, 1.0, 2.55]} visible={false} onClick={(event) => { event.stopPropagation(); onVisit(); }}>
        <boxGeometry args={[3, 2.5, 2]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
    </group>
  );
}

function Terrain({ selected, onVisit }: { selected: BarnId | null; onVisit: (id: BarnId) => void }) {
  return (
    <>
      <color attach="background" args={["#8d9e88"]} />
      <fog attach="fog" args={["#8d9e88", 22, 60]} />
      <hemisphereLight args={["#fff4dc", "#405d49", 2.35]} />
      <ambientLight intensity={0.65} />
      <directionalLight castShadow position={[6, 12, 6]} intensity={3.0} color="#ffebc7" shadow-mapSize={[1024, 1024]} shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-normalBias={0.04} />
      <directionalLight position={[-7, 4, -9]} intensity={1.25} color="#c1d7c7" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.07, -3]} receiveShadow>
        <planeGeometry args={[110, 110]} />
        <meshStandardMaterial color="#6b8564" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, -3]}>
        <planeGeometry args={[2.0, 27]} />
        <meshStandardMaterial color="#9b987e" roughness={1} />
      </mesh>
      {BARNS.map((barn) => <BarnBuilding key={barn.id} barn={barn} active={selected === barn.id} onVisit={() => onVisit(barn.id)} />)}
      {[-11, -8.8, -6.6, -4.4, -2.2, 0, 2.2, 4.4, 6.6, 8.8, 11].map((x, index) => (
        <group key={index}>
          <mesh position={[x, 0.46, -14.7]} castShadow>
            <boxGeometry args={[0.12, 0.92, 0.12]} />
            <meshStandardMaterial color="#dcc39a" roughness={0.95} />
          </mesh>
          {index < 10 && [0.35, 0.7].map((y) => (
            <mesh key={y} position={[x + 1.1, y, -14.7]}>
              <boxGeometry args={[2.2, 0.066, 0.058]} />
              <meshStandardMaterial color="#dcc39a" roughness={0.95} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

function HorseActor({ horse, active, journey, barn, motion, onReached, positionRef, onLoaded }: {
  horse: (typeof HORSES)[number]; active: boolean; journey: Journey; barn: Barn | undefined;
  motion: Motion; onReached: (returning: boolean) => void; positionRef: MutableRefObject<Vector3>;
  onLoaded: (id: HorseId, clips: string[]) => void;
}) {
  const gltf = useLoader(GLTFLoader, horse.file);
  const root = useRef<Group>(null);
  const cached = useMemo(() => {
    const scene = clone(gltf.scene);
    scene.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(scene);
    const center = bounds.getCenter(new Vector3());
    const scale = 2.25 / Math.max(0.01, bounds.getSize(new Vector3()).y);
    scene.traverse((node) => {
      const mesh = node as Mesh;
      if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = false; }
    });
    return { scene, scale, offset: [-center.x * scale, -bounds.min.y * scale, -center.z * scale] as [number, number, number] };
  }, [gltf.scene]);
  const mixer = useMemo(() => new AnimationMixer(cached.scene), [cached.scene]);
  const clipName: Motion = active && (journey === "going" || journey === "returning") ? "Walking" : active && journey === "home" ? motion : "Still";
  useEffect(() => { onLoaded(horse.id, gltf.animations.map((a) => a.name)); }, [gltf.animations, horse.id, onLoaded]);
  useEffect(() => {
    mixer.stopAllAction();
    const clip = gltf.animations.find((a) => a.name === clipName);
    if (clip) mixer.clipAction(clip).reset().setLoop(LoopRepeat, Infinity).play();
    return () => { mixer.stopAllAction(); };
  }, [clipName, gltf.animations, mixer]);
  const signaled = useRef(false);
  useEffect(() => { signaled.current = false; }, [journey, barn?.id]);
  useFrame((_, frameDelta) => {
    const delta = Math.min(frameDelta, 0.05);
    if (!root.current) return;
    if (active) {
      if (journey === "going" || journey === "returning") {
        const targetX = journey === "returning" ? horse.homeX : barn?.x ?? horse.homeX;
        const targetZ = journey === "returning" ? HOME_Z : (barn?.z ?? 0) + 0.20;
        const dx = targetX - root.current.position.x;
        const dz = targetZ - root.current.position.z;
        const distance = Math.hypot(dx, dz);
        const step = Math.min(distance, delta * 2.15);
        if (distance > 0.02) {
          root.current.position.x += (dx / distance) * step;
          root.current.position.z += (dz / distance) * step;
          const yaw = Math.atan2(dx, dz);
          root.current.rotation.y = MathUtils.damp(root.current.rotation.y, yaw, 5, delta);
        } else if (!signaled.current) {
          signaled.current = true;
          onReached(journey === "returning");
        }
      }
      positionRef.current.copy(root.current.position);
    }
    if (clipName !== "Still") mixer.update(delta);
  });
  return (
    <group ref={root} position={[horse.homeX, 0, HOME_Z]} visible={!active || journey !== "inside"}>
      <group position={cached.offset} scale={cached.scale}>
        <primitive object={cached.scene} />
      </group>
    </group>
  );
}

function TrackingCamera({ journey, barn, horseX, positionRef, angle, zoom }: {
  journey: Journey; barn: Barn | undefined; horseX: number; positionRef: MutableRefObject<Vector3>; angle: number; zoom: number;
}) {
  const { camera, size } = useThree();
  const focus = useRef(new Vector3(0, 1, -2));
  const goal = useRef(new Vector3());
  useFrame((_, dt) => {
    const ease = 1 - Math.exp(-3 * Math.min(dt, 0.05));
    if (journey === "going") goal.current.set(positionRef.current.x, 1.3, positionRef.current.z - 2.6);
    else if (journey === "inside" && barn) goal.current.set(barn.x, 1.6, barn.z);
    else if (journey === "returning") goal.current.set(positionRef.current.x, 1.3, positionRef.current.z - 1.4);
    else goal.current.set(horseX / 6, 1.2, -3.0);
    focus.current.lerp(goal.current, ease);
    const aspect = size.width / Math.max(1, size.height);
    const dist = (journey === "home" ? Math.max(18.4, 16 / Math.max(0.8, aspect)) : Math.max(9.6, 7.8 / Math.max(0.72, aspect))) / zoom;
    const rad = angle * Math.PI / 180;
    goal.current.set(focus.current.x + Math.sin(rad) * dist, focus.current.y + dist * 0.33, focus.current.z + Math.cos(rad) * dist);
    camera.position.lerp(goal.current, ease);
    camera.lookAt(focus.current);
  });
  return null;
}

export default function NavigablePasture() {
  const [horseId, setHorseId] = useState<HorseId>("clydesdale");
  const [motion, setMotion] = useState<Motion>("Still");
  const [destination, setDestination] = useState<BarnId | null>(null);
  const [journey, setJourney] = useState<Journey>("home");
  const [angle, setAngle] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [loaded, setLoaded] = useState<Record<string, string[]>>({});
  const [issue, setIssue] = useState("");
  const [reduceMotion, setReduceMotion] = useState(false);
  const positionRef = useRef(new Vector3(-1.65, 0, HOME_Z));
  const barn = BARNS.find((item) => item.id === destination);
  const ready = HORSES.every((h) => loaded[h.id]?.includes("Walking") && loaded[h.id]?.includes("Running"));
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
  }, []);
  const onLoaded = useCallback((id: HorseId, clips: string[]) => {
    setLoaded((current) => current[id]?.join("|") === clips.join("|") ? current : { ...current, [id]: clips });
  }, []);
  const onReached = useCallback((returning: boolean) => {
    if (returning) { setJourney("home"); setDestination(null); setMotion("Still"); }
    else setJourney("inside");
  }, []);
  const choose = useCallback((id: BarnId) => {
    if (!ready || issue) return;
    setDestination(id);
    setMotion("Still");
    setJourney(reduceMotion ? "inside" : "going");
  }, [issue, ready, reduceMotion]);
  const returnHome = () => {
    if (journey === "home") return;
    setMotion("Still");
    setJourney(reduceMotion ? "home" : "returning");
    if (reduceMotion) { setDestination(null); }
  };
  const status = issue ? "3D unavailable" : !ready ? "Preparing the horses…" :
    journey === "going" ? "Walking to " + barn?.title + "…" :
    journey === "inside" ? "Inside the " + barn?.title + " experience" :
    journey === "returning" ? "Returning to the pasture…" : "Choose a barn to begin";
  return (
    <main className="relative flex h-[100dvh] min-h-[380px] flex-col overflow-hidden bg-[#344d3e] text-[#f7eddb]">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="absolute inset-0 touch-none">
          {!issue && (
            <SceneError onError={() => setIssue("Unable to load the ranch's 3D scene.")}>
              <Canvas
                shadows dpr={[1, 1.35]}
                camera={{ position: [0, 7, 18], fov: 44, near: 0.1, far: 110 }}
                gl={{ antialias: true, powerPreference: "high-performance" }}
                fallback={<p className="p-5 text-white">3D graphics are not supported on this device.</p>}
                onCreated={({ gl }) => {
                  gl.domElement.addEventListener("webglcontextlost", (e) => {
                    e.preventDefault();
                    setIssue("The graphics connection was lost.");
                  }, { once: true });
                }}
              >
                <TrackingCamera journey={journey} barn={barn} horseX={HORSES.find((h) => h.id === horseId)?.homeX ?? 0} positionRef={positionRef} angle={angle} zoom={zoom} />
                <Terrain selected={destination} onVisit={choose} />
                <Suspense fallback={null}>
                  {HORSES.map((h) =>
                    <HorseActor
                      key={h.id} horse={h} active={horseId === h.id}
                      journey={journey} barn={barn} motion={motion}
                      onReached={onReached} positionRef={positionRef} onLoaded={onLoaded}
                    />
                  )}
                </Suspense>
              </Canvas>
            </SceneError>
          )}
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-[#12291f]/95 via-[#12291f]/45 to-transparent px-4 pb-12 pt-4 sm:px-8 sm:pt-7">
          <div className="flex items-start justify-between gap-3">
            <div className="max-w-[70%]">
              <a href="/" className="pointer-events-auto inline-flex min-h-9 items-center text-[10px] font-bold uppercase tracking-[.17em] text-[#f4ddb3] hover:underline">← JD&apos;s Horse Ranch</a>
              <h1 className="font-editorial mt-1 text-[clamp(1.5rem,3.4vw,3.2rem)] leading-tight">The <em>Pasture Experience</em></h1>
              <p className="hidden text-xs text-[#e8e5d7] sm:block">Choose a destination. Watch your horse arrive. Explore JD&apos;s offerings.</p>
            </div>
            <a href="tel:+14049812361" className="pointer-events-auto inline-flex min-h-10 shrink-0 items-center border border-[#e6c89c] bg-[#17382b]/85 px-3 text-[10px] font-bold uppercase tracking-[.1em] hover:bg-[#e8d2ac] hover:text-[#153426] sm:px-5">Call JD ↗</a>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-[98px] z-10 flex justify-center px-3 sm:top-[122px]">
          <p role="status" aria-live="polite" data-journey={journey} className="max-w-[90%] border border-[#e3cfad]/35 bg-[#142e24]/80 px-4 py-2 text-center text-[11px] font-semibold tracking-[.02em] text-[#f1e8d8]">{status}</p>
        </div>
        {journey === "inside" && barn && (
          <aside aria-label={barn.title + " information"} className="absolute bottom-3 left-3 right-3 z-20 max-h-[63%] overflow-y-auto border border-[#e7d0a9]/55 bg-[#18362a]/95 p-5 shadow-[0_18px_55px_rgba(0,0,0,.5)] backdrop-blur-md sm:bottom-auto sm:left-auto sm:right-8 sm:top-[16%] sm:w-[380px] sm:max-h-[79%] sm:p-7">
            <div className="flex items-center justify-between gap-3 border-b border-[#e7d0a9]/25 pb-3">
              <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#e5c89c]">{barn.index} · Inside the barn</p>
              <button type="button" onClick={returnHome} aria-label="Leave the barn and return to pasture" className="min-h-9 min-w-9 border border-[#e7d0a9]/50 text-lg hover:bg-white/10">×</button>
            </div>
            <h2 className="font-editorial mt-5 text-[clamp(1.7rem,3vw,2.6rem)] leading-tight">{barn.heading}</h2>
            <p className="mt-4 text-sm leading-7 text-[#e4e6d7]">{barn.detail}</p>
            <p className="mt-3 text-xs leading-6 text-[#d7cfb8]">Appointments, details, and horse availability are confirmed directly with JD.</p>
            <a href={barn.href} className="mt-5 flex min-h-12 items-center justify-between bg-[#e9d2aa] px-4 text-[11px] font-bold uppercase tracking-[.08em] text-[#183429] hover:bg-white">Explore details <span aria-hidden="true">↗</span></a>
            <a href="tel:+14049812361" className="mt-2 flex min-h-12 items-center justify-between border border-[#d9c49f] px-4 text-[11px] font-bold uppercase tracking-[.08em] hover:bg-white/10">Call JD to inquire <span aria-hidden="true">↗</span></a>
            <button type="button" onClick={returnHome} className="mt-5 min-h-10 text-xs font-semibold text-[#e6cba0] underline underline-offset-4">← Walk back to pasture</button>
          </aside>
        )}
        {(issue || !ready) && <div className="pointer-events-none absolute left-4 top-[148px] z-10 max-w-xs border border-white/35 bg-[#132e23]/85 p-4 text-sm" role="status">{issue || "Loading Evan's original rigged horses…"}</div>}
      </div>
      <nav aria-label="Interactive ranch destinations and horse controls" className="relative z-30 shrink-0 border-t border-[#dfc49c]/35 bg-[#142b24] px-3 pb-[max(.6rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:py-4">
        <div className="mx-auto flex max-w-[1350px] flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="hidden min-w-20 text-[10px] font-bold uppercase tracking-[.19em] text-[#d9bf98] sm:block">Explore</span>
            <div className="flex flex-1 items-center gap-2 overflow-x-auto pb-1">
              {BARNS.map((b) => (
                <button key={b.id} type="button" data-barn={b.id} onClick={() => choose(b.id)} aria-pressed={destination === b.id}
                  disabled={!ready || !!issue || journey === "going" || journey === "returning"}
                  className={"min-h-11 shrink-0 border px-3 text-[11px] font-semibold transition-colors disabled:opacity-45 sm:px-5 " + (destination === b.id ? "border-[#f0d6aa] bg-[#f0d6aa] text-[#183326]" : "border-[#bea986]/55 text-[#f4e9d4] hover:bg-white/10")}
                >{b.title}</button>
              ))}
              <button type="button" onClick={returnHome} disabled={journey === "home"} className="min-h-11 shrink-0 border border-[#bea986]/55 px-3 text-[11px] font-semibold disabled:opacity-45 sm:px-5">← Pasture</button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-[#d3bb96]/20 pt-3">
            <span className="hidden min-w-20 text-[10px] font-bold uppercase tracking-[.19em] text-[#d9bf98] sm:block">Horse</span>
            {HORSES.map((h) => <button key={h.id} type="button" aria-pressed={horseId === h.id} disabled={journey !== "home"}
              onClick={() => { setHorseId(h.id); positionRef.current.set(h.homeX, 0, HOME_Z); }}
              className={"min-h-10 border px-3 text-[11px] font-semibold disabled:opacity-45 " + (horseId === h.id ? "border-[#e9d2aa] bg-[#e9d2aa] text-[#163125]" : "border-[#bba681]/40 text-[#f2e8d6]")}
            >{h.label}</button>)}
            <span className="mx-1 hidden h-6 w-px bg-[#bea986]/35 sm:block" />
            {(["Still", "Walking", "Running"] as const).map((m) => <button key={m} type="button" onClick={() => setMotion(m)} aria-pressed={motion === m} disabled={!ready || journey !== "home"}
              className={"min-h-10 border px-3 text-[11px] font-semibold disabled:opacity-40 " + (motion === m ? "border-[#e9d2aa] bg-[#e9d2aa] text-[#163125]" : "border-[#bba681]/40 text-[#f2e8d6]")}
            >{m === "Still" ? "Pause" : m === "Walking" ? "Walk" : "Run"}</button>)}
            <div className="ml-auto flex gap-1.5">
              <button type="button" aria-label="Rotate camera left" onClick={() => setAngle((v) => v - 20)} className="min-h-10 min-w-10 border border-[#bba681]/40 text-lg">↶</button>
              <button type="button" aria-label="Rotate camera right" onClick={() => setAngle((v) => v + 20)} className="min-h-10 min-w-10 border border-[#bba681]/40 text-lg">↷</button>
              <button type="button" aria-label="Zoom in" onClick={() => setZoom((v) => MathUtils.clamp(v + 0.12, 0.8, 1.4))} className="min-h-10 min-w-10 border border-[#bba681]/40 text-lg">+</button>
              <button type="button" aria-label="Zoom out" onClick={() => setZoom((v) => MathUtils.clamp(v - 0.12, 0.8, 1.4))} className="min-h-10 min-w-10 border border-[#bba681]/40 text-lg">−</button>
            </div>
          </div>
        </div>
      </nav>
    </main>
  );
}
