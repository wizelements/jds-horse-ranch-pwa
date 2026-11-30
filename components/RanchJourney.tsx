"use client";

import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { AnimationMixer, Box3, CanvasTexture, Color, LoopRepeat, MathUtils, SRGBColorSpace, Vector3, type AnimationAction, type Group, type Mesh } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

type StopId = "rides" | "lessons" | "events";
type Phase = "ready" | "travelling" | "arrived";
type Journey = { id: StopId; serial: number };
type HorseId = "clydesdale" | "tan";
type Stop = { id: StopId; short: string; title: string; copy: string; href: string; action: string };

const STOPS: readonly Stop[] = [
  { id: "rides", short: "Trail Rides", title: "The Trail Ride Barn", copy: "Explore guided horseback trail rides in the Fairburn countryside. JD reviews ride requests personally and confirms availability before an appointment.", href: "/guided-horseback-trail-rides-fairburn-ga", action: "Explore trail rides & prices" },
  { id: "lessons", short: "Riding Lessons", title: "The Riding Lesson Barn", copy: "Find your confidence in the saddle with riding lessons. See the published options, then talk directly with JD about the right experience.", href: "/horseback-riding-lessons-fairburn-ga", action: "Explore lessons & prices" },
  { id: "events", short: "Special Occasions", title: "The Celebration Barn", copy: "Make an occasion feel a little more memorable at the ranch. Discover available special-event experiences and coordinate the details with JD.", href: "/horseback-riding-special-events-fairburn-ga", action: "Explore special occasions" },
];
const HORSES = [
  { id: "clydesdale" as const, file: "/models/rigged-clydesdale-animated.glb", side: -1 },
  { id: "tan" as const, file: "/models/rigged-tan-animated.glb", side: 1 },
];

const stopPosition = (id: StopId, compact: boolean) => {
  const lane = id === "rides" ? -1 : id === "events" ? 1 : 0;
  return new Vector3(lane * (compact ? 2.05 : 3.8), 0, compact ? -4.85 : -6.45);
};

class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function HorseActor({ horse, journey, compact, onReady, onArrival }: {
  horse: typeof HORSES[number];
  journey: Journey | null;
  compact: boolean;
  onReady: (id: HorseId, clips: string[]) => void;
  onArrival: (id: StopId, serial: number) => void;
}) {
  const gltf = useLoader(GLTFLoader, horse.file);
  const root = useRef<Group>(null);
  const origin = useMemo(() => new Vector3(horse.side * (compact ? .73 : 1.1), 0, compact ? 2.45 : 2.8), [horse.side, compact]);
  const prepared = useMemo(() => {
    const scene = clone(gltf.scene);
    scene.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(scene);
    const center = bounds.getCenter(new Vector3());
    const scale = (horse.id === "clydesdale" ? 2.32 : 2.08) / Math.max(bounds.getSize(new Vector3()).y, .01);
    scene.traverse((node) => {
      const mesh = node as Mesh;
      if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = false; }
    });
    return { scene, scale, offset: [-center.x * scale, -bounds.min.y * scale, -center.z * scale] as [number, number, number] };
  }, [gltf.scene, horse.id]);
  const mixer = useMemo(() => new AnimationMixer(prepared.scene), [prepared.scene]);
  const action = useRef<AnimationAction | null>(null);
  const gait = useRef<"Still" | "Running" | "Walking">("Still");
  const travel = useRef<{ serial: number; id: StopId; from: Vector3; to: Vector3; elapsed: number; duration: number } | null>(null);
  const completed = useRef(-1);

  useEffect(() => { onReady(horse.id, gltf.animations.map((clip) => clip.name)); }, [gltf.animations, horse.id, onReady]);
  useEffect(() => {
    if (!journey) {
      travel.current = null;
      return;
    }
    const from = root.current?.position.clone() || origin.clone();
    const barn = stopPosition(journey.id, compact);
    const to = new Vector3(barn.x + horse.side * (compact ? .35 : .64), 0, barn.z + (compact ? 1.8 : 2.35));
    const distance = from.distanceTo(to);
    travel.current = { serial: journey.serial, id: journey.id, from, to, elapsed: 0, duration: MathUtils.clamp(distance / 2.15, 2.35, 4.5) };
    completed.current = -1;
  }, [journey, compact, horse.side, origin]);

  const playGait = (next: "Still" | "Running" | "Walking") => {
    if (gait.current === next) return;
    if (next === "Still") {
      if (action.current) action.current.paused = true; // Hold the final stance, not a frozen sliding root.
    } else {
      const clip = gltf.animations.find((item) => item.name.toLowerCase() === next.toLowerCase());
      if (clip) {
        const nextAction = mixer.clipAction(clip);
        const previous = action.current;
        nextAction.reset();
        nextAction.paused = false;
        nextAction.setLoop(LoopRepeat, Infinity).play();
        if (previous && previous !== nextAction) {
          previous.paused = false;
          previous.crossFadeTo(nextAction, .24, true);
        } else nextAction.fadeIn(.18);
        action.current = nextAction;
      }
    }
    gait.current = next;
  };

  useFrame((_, delta) => {
    const rootGroup = root.current;
    if (!rootGroup) return;
    const frame = Math.min(delta, .05);
    const run = travel.current;
    if (run && run.serial !== completed.current) {
      run.elapsed += frame;
      const t = Math.min(1, run.elapsed / run.duration);
      // Measured body translation stays synchronized with a real rigged gait.
      const eased = t * t * (3 - 2 * t);
      const x = MathUtils.lerp(run.from.x, run.to.x, eased);
      const z = MathUtils.lerp(run.from.z, run.to.z, eased);
      const offset = Math.sin(Math.PI * t) * (horse.side === -1 ? -.16 : .16);
      rootGroup.position.set(x + offset, 0, z);
      const heading = Math.atan2(run.to.x - run.from.x, run.to.z - run.from.z);
      rootGroup.rotation.y = MathUtils.damp(rootGroup.rotation.y, heading, 4.2, frame);
      playGait(t > .83 ? "Walking" : "Running");
      mixer.update(frame);
      if (t >= 1) {
        playGait("Still");
        completed.current = run.serial;
        if (horse.id === "clydesdale") onArrival(run.id, run.serial);
      }
    } else {
      playGait("Still");
    }
  });
  useEffect(() => () => { mixer.stopAllAction(); mixer.uncacheRoot(prepared.scene); }, [mixer, prepared.scene]);

  return (
    <group ref={root} position={[origin.x, origin.y, origin.z]}>
      <group position={prepared.offset} scale={prepared.scale}>
        <primitive object={prepared.scene} />
      </group>
    </group>
  );
}

function BarnSign({ label }: { label: string }) {
  const texture = useMemo(() => {
    const surface = document.createElement("canvas");
    surface.width = 512;
    surface.height = 130;
    const ctx = surface.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#263c31";
      ctx.fillRect(0, 0, 512, 130);
      ctx.strokeStyle = "#d9bd8b";
      ctx.lineWidth = 5;
      ctx.strokeRect(6, 6, 500, 118);
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.font = "bold 43px Georgia, serif";
      ctx.fillStyle = "#f5e8d3";
      ctx.fillText(label, 256, 68, 475);
    }
    const map = new CanvasTexture(surface);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [label]);
  useEffect(() => () => { texture.dispose(); }, [texture]);
  return (
    <mesh position={[0, 2.32, 1.58]} castShadow>
      <planeGeometry args={[2.42, .62]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function Barn({ stop, compact, selected, arrived, onSelect }: {
  stop: Stop;
  compact: boolean;
  selected: boolean;
  arrived: boolean;
  onSelect: (id: StopId) => void;
}) {
  const center = stopPosition(stop.id, compact);
  const scale = compact ? .78 : 1.06;
  const highlighted = selected ? "#eac78b" : "#b8996e";
  return (
    <group
      position={[center.x, 0, center.z]}
      scale={scale}
      onClick={(event) => { event.stopPropagation(); onSelect(stop.id); }}
      onPointerOver={(event) => { event.stopPropagation(); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      <mesh position={[0, .09, 0]} receiveShadow>
        <boxGeometry args={[3.05, .18, 2.6]} />
        <meshStandardMaterial color="#b7b09a" roughness={.92} />
      </mesh>
      <mesh position={[0, 1.03, -.06]} castShadow receiveShadow>
        <boxGeometry args={[2.82, 1.90, 2.20]} />
        <meshStandardMaterial color={selected ? "#9a7453" : "#876649"} roughness={.9} />
      </mesh>
      {[-1.34, 1.34].map((x) => (
        <group key={x}>
          <mesh position={[x, 1.13, 1.08]} castShadow>
            <boxGeometry args={[.16, 2.17, .19]} />
            <meshStandardMaterial color="#d1ab79" roughness={.75} />
          </mesh>
          <mesh position={[x, 1.13, -1.08]} castShadow>
            <boxGeometry args={[.16, 2.17, .19]} />
            <meshStandardMaterial color="#d1ab79" roughness={.75} />
          </mesh>
        </group>
      ))}
      <mesh position={[-.73, 2.16, 0]} rotation={[0, 0, Math.PI / 5]} castShadow>
        <boxGeometry args={[1.77, .17, 2.76]} />
        <meshStandardMaterial color="#3f473e" metalness={.18} roughness={.55} />
      </mesh>
      <mesh position={[.73, 2.16, 0]} rotation={[0, 0, -Math.PI / 5]} castShadow>
        <boxGeometry args={[1.77, .17, 2.76]} />
        <meshStandardMaterial color="#3f473e" metalness={.18} roughness={.55} />
      </mesh>
      <mesh position={[0, 1.01, 1.08]}>
        <boxGeometry args={[1.42, 1.79, .07]} />
        <meshStandardMaterial color="#1a2a24" roughness={.85} />
      </mesh>
      <group position={[.7, .96, 1.15]} rotation={[0, arrived ? -1.12 : 0, 0]}>
        <mesh position={[-.68, 0, 0]} castShadow>
          <boxGeometry args={[1.33, 1.71, .12]} />
          <meshStandardMaterial color="#6f4a32" roughness={.85} />
        </mesh>
        {[ -.48, 0, .48 ].map((x) => (
          <mesh key={x} position={[x - .68, 0, .075]}>
            <boxGeometry args={[.045, 1.55, .035]} />
            <meshStandardMaterial color="#c19565" roughness={.74} />
          </mesh>
        ))}
      </group>
      {[ -.88, .88 ].map((x) => (
        <mesh key={x} position={[x, 1.27, 1.205]}>
          <boxGeometry args={[.29, .38, .055]} />
          <meshStandardMaterial color="#e0c99e" emissive={selected ? "#a77940" : "#432b18"} emissiveIntensity={selected ? .6 : .2} />
        </mesh>
      ))}
      <mesh position={[0, 2.32, 1.49]}>
        <boxGeometry args={[2.53, .72, .16]} />
        <meshStandardMaterial color="#263b31" roughness={.83} />
      </mesh>
      <BarnSign label={stop.id === "rides" ? "TRAIL RIDES" : stop.id === "lessons" ? "LESSONS" : "CELEBRATE"} />
      <mesh position={[0, .06, 1.8]} receiveShadow>
        <boxGeometry args={[1.38, .07, 1.3]} />
        <meshStandardMaterial color={highlighted} roughness={.92} />
      </mesh>
    </group>
  );
}

function Grounds({ compact }: { compact: boolean }) {
  return (
    <>
      <color attach="background" args={["#587568"]} />
      <fog attach="fog" args={["#587568", 19, 42]} />
      <hemisphereLight args={["#fff3d9", "#345446", 1.9]} />
      <ambientLight intensity={.56} />
      <directionalLight castShadow position={[5, 10, 6]} intensity={2.7} color="#ffe3b9" shadow-mapSize={[1024, 1024]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={11} shadow-camera-bottom={-11} shadow-normalBias={.05} />
      <directionalLight position={[-6, 4, -3]} intensity={1.05} color="#d4e9df" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.08, -2]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#77926d" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.07, -3]} receiveShadow>
        <circleGeometry args={[compact ? 8 : 12, 80]} />
        <meshStandardMaterial color="#8b9f75" roughness={1} />
      </mesh>
      {STOPS.map((stop) => {
        const end = stopPosition(stop.id, compact);
        const start = new Vector3(0, 0, 2.7);
        const dest = new Vector3(end.x, 0, end.z + 1.8);
        const length = start.distanceTo(dest);
        const angle = Math.atan2(dest.x - start.x, dest.z - start.z);
        return (
          <mesh key={stop.id} position={[(start.x + dest.x) / 2, -.04, (start.z + dest.z) / 2]} rotation={[0, angle, 0]} receiveShadow>
            <boxGeometry args={[compact ? .45 : .66, .035, length]} />
            <meshStandardMaterial color="#b4a78a" roughness={1} />
          </mesh>
        );
      })}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (compact ? 5.1 : 8), 0, -7.8]}>
          <mesh position={[0, .9, 0]} castShadow>
            <cylinderGeometry args={[.16, .25, 1.8, 6]} />
            <meshStandardMaterial color="#654a32" roughness={1} />
          </mesh>
          <mesh position={[0, 2.15, 0]} castShadow>
            <coneGeometry args={[1.0, 2.7, 7]} />
            <meshStandardMaterial color="#315b42" roughness={1} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function CameraGuide({ phase, destination, compact }: { phase: Phase; destination: StopId | null; compact: boolean }) {
  const { camera, invalidate } = useThree();
  const look = useRef(new Vector3(0, 1, -1.45));
  const desired = useRef(new Vector3());
  useFrame((_, delta) => {
    const barn = destination ? stopPosition(destination, compact) : null;
    const arrived = phase === "arrived" && barn;
    const target = arrived ? new Vector3(barn.x, 1.0, barn.z + 1.0) : new Vector3(0, 1, -1.45);
    const position = arrived
      ? new Vector3(barn!.x + (compact ? 1.1 : 2.35), compact ? 4.4 : 4.9, barn!.z + (compact ? 8.8 : 9.8))
      : new Vector3(0, compact ? 5.1 : 5.85, compact ? 11.7 : 13.8);
    const step = 1 - Math.exp(-Math.min(delta, .06) * 3.3);
    look.current.lerp(target, step);
    camera.position.lerp(position, step);
    camera.lookAt(look.current);
    if (camera.position.distanceTo(position) > .02 || look.current.distanceTo(target) > .02) invalidate();
  });
  return null;
}

function RanchScene({ journey, phase, destination, reduced, onArrival, onReady, onSelect }: {
  journey: Journey | null;
  phase: Phase;
  destination: StopId | null;
  reduced: boolean;
  onArrival: (id: StopId, serial: number) => void;
  onReady: (id: HorseId, clips: string[]) => void;
  onSelect: (id: StopId) => void;
}) {
  const { size } = useThree();
  const compact = size.width < 640;
  return (
    <>
      <CameraGuide phase={phase} destination={destination} compact={compact} />
      <Grounds compact={compact} />
      {STOPS.map((stop) => (
        <Barn key={stop.id} stop={stop} compact={compact} selected={stop.id === destination} arrived={phase === "arrived" && stop.id === destination} onSelect={onSelect} />
      ))}
      <Suspense fallback={null}>
        {HORSES.map((horse) => (
          <HorseActor key={horse.id} horse={horse} compact={compact} journey={reduced ? null : journey} onReady={onReady} onArrival={onArrival} />
        ))}
      </Suspense>
    </>
  );
}

export default function RanchJourney() {
  const [journey, setJourney] = useState<Journey | null>(null);
  const [destination, setDestination] = useState<StopId | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [panel, setPanel] = useState<StopId | null>(null);
  const [reduced, setReduced] = useState(false);
  const [loaded, setLoaded] = useState<Record<string, string[]>>({});
  const [issue, setIssue] = useState("");
  const [drawer, setDrawer] = useState(false);
  const nonce = useRef(0);
  const panelTitle = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const refresh = () => setReduced(media.matches);
    refresh();
    media.addEventListener("change", refresh);
    return () => media.removeEventListener("change", refresh);
  }, []);
  useEffect(() => { if (panel) panelTitle.current?.focus(); }, [panel]);
  const onReady = useCallback((id: HorseId, clips: string[]) => {
    setLoaded((previous) => previous[id]?.join(",") === clips.join(",") ? previous : { ...previous, [id]: clips });
  }, []);
  const ready = HORSES.every((horse) => loaded[horse.id]?.includes("Walking") && loaded[horse.id]?.includes("Running"));
  const choose = useCallback((id: StopId) => {
    setDestination(id);
    setDrawer(false);
    if (reduced || !ready || issue) {
      setJourney(null);
      setPhase("arrived");
      setPanel(id);
      return;
    }
    nonce.current += 1;
    setJourney({ id, serial: nonce.current });
    setPhase("travelling");
    setPanel(null);
  }, [ready, reduced, issue]);
  const arrived = useCallback((id: StopId, serial: number) => {
    if (nonce.current !== serial) return;
    setPhase("arrived");
    setPanel(id);
  }, []);
  const showDetails = () => {
    if (destination) {
      setJourney(null);
      setPhase("arrived");
      setPanel(destination);
    }
  };
  const active = STOPS.find((stop) => stop.id === panel);
  const label = phase === "travelling" && destination ? "Horses are headed to " + STOPS.find((s) => s.id === destination)?.short : "Choose a barn to explore JD's ranch";
  return (
    <main className="relative flex h-[100dvh] min-h-[370px] w-full flex-col overflow-hidden bg-[#587568] text-[#f9f0df]">
      <h1 className="sr-only">JD&apos;s Horse Ranch — explore the 3D pasture</h1>
      <div className="relative min-h-0 flex-1">
        {!issue && (
          <SceneBoundary onFailure={() => setIssue("The 3D view could not load. You can still use the destinations below.")}>
            <Canvas
              shadows
              dpr={[1, 1.3]}
              frameloop={phase === "travelling" ? "always" : "demand"}
              camera={{ position: [0, 5.6, 13], fov: 43, near: .1, far: 110 }}
              gl={{ alpha: false, antialias: true, powerPreference: "high-performance" }}
              fallback={<span className="block p-5">3D graphics are unavailable here. Use the destination buttons below.</span>}
              onCreated={({ gl }) => {
                gl.domElement.addEventListener("webglcontextlost", (e) => {
                  e.preventDefault();
                  setIssue("Graphics were interrupted. The menu and booking links remain available.");
                }, { once: true });
              }}
            >
              <RanchScene journey={journey} phase={phase} destination={destination} reduced={reduced} onArrival={arrived} onReady={onReady} onSelect={choose} />
            </Canvas>
          </SceneBoundary>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 bg-gradient-to-b from-[#1a3129]/85 via-[#1a3129]/30 to-transparent px-4 pb-9 pt-4 sm:px-7 sm:pt-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#ebd3a5]">JD&apos;s Horse Ranch · Interactive pasture</p>
            <p className="mt-1 max-w-[230px] text-[11px] text-white/85 sm:max-w-none">Tap a 3D barn or a destination below</p>
          </div>
          <a href="/" className="pointer-events-auto rounded-sm border border-white/60 bg-[#153026]/60 px-3 py-2 text-xs font-semibold text-white">Exit</a>
        </div>
        {(!ready || issue) && (
          <p role="status" className="pointer-events-none absolute left-3 top-20 z-20 max-w-[275px] rounded-sm bg-[#132e25]/90 px-3 py-2 text-xs leading-5 text-white sm:left-7">
            {issue || "Preparing the original animated horses…"}
          </p>
        )}
        {phase === "travelling" && (
          <div className="absolute inset-x-3 bottom-4 z-20 mx-auto flex max-w-md items-center justify-between gap-3 rounded-sm border border-[#ddc59b]/50 bg-[#153026]/90 p-3 shadow-lg">
            <p className="min-w-0 text-xs text-[#f0e6d7]">On the way to {STOPS.find((s) => s.id === destination)?.short}…</p>
            <button type="button" onClick={showDetails} className="shrink-0 rounded-sm bg-[#e7d0aa] px-3 py-2 text-xs font-semibold text-[#19372d]">View details now</button>
          </div>
        )}
        {active && (
          <section aria-label={active.title} className="absolute inset-x-3 bottom-3 z-20 mx-auto max-w-[550px] rounded-sm border border-[#d7bd90]/60 bg-[#142d24]/95 p-4 shadow-[0_16px_40px_rgba(0,0,0,.3)] sm:bottom-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#e1c491]">You&apos;ve arrived</p>
                <h2 ref={panelTitle} tabIndex={-1} className="font-editorial mt-1 text-2xl leading-tight outline-none sm:text-3xl">{active.title}</h2>
              </div>
              <button type="button" onClick={() => setPanel(null)} aria-label="Close barn information" className="min-h-10 min-w-10 rounded border border-white/35 text-lg">×</button>
            </div>
            <p className="mt-3 text-sm leading-6 text-[#e6ebdf]">{active.copy}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={active.href} className="inline-flex min-h-11 items-center rounded-sm bg-[#e8d2ab] px-4 text-xs font-bold text-[#18372a]">{active.action}</a>
              <a href="tel:+14049812361" className="inline-flex min-h-11 items-center rounded-sm border border-[#e5d3b4]/65 px-4 text-xs font-bold">Call JD</a>
            </div>
            <p className="mt-3 text-[11px] text-[#cad6c8]">Visits by appointment. The 3D horses illustrate the experience, not confirmed ride assignments.</p>
          </section>
        )}
        {drawer && (
          <section aria-label="All ranch destinations" className="absolute inset-x-3 bottom-4 z-20 mx-auto max-w-md border border-[#dbc59e]/65 bg-[#142d24]/95 p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl">Explore the ranch</h2>
              <button type="button" onClick={() => setDrawer(false)} className="min-h-11 min-w-11 border border-white/30" aria-label="Close destinations">×</button>
            </div>
            <nav className="mt-3 grid gap-2" aria-label="Choose a barn">
              {STOPS.map((stop) => <button type="button" key={stop.id} onClick={() => choose(stop.id)} className="min-h-12 border-b border-white/20 py-2 text-left text-sm font-semibold">{stop.short} <span aria-hidden="true">↗</span></button>)}
              <a href="/#experiences" className="min-h-11 py-3 text-sm underline underline-offset-4">See every experience &amp; published price</a>
              <a href="/visit-jds-horse-ranch-fairburn-ga" className="min-h-11 py-3 text-sm underline underline-offset-4">Plan your visit</a>
            </nav>
          </section>
        )}
      </div>
      <nav aria-label="Ranch navigation" className="relative z-30 w-full shrink-0 border-t border-[#d8be91]/40 bg-[#142c23] px-2 py-2 pb-[max(.5rem,env(safe-area-inset-bottom))] sm:px-5">
        <div className="mx-auto flex max-w-[1050px] items-center gap-1.5 overflow-x-auto sm:justify-center sm:gap-3">
          {STOPS.map((stop) => (
            <button
              key={stop.id}
              type="button"
              onClick={() => choose(stop.id)}
              aria-current={destination === stop.id ? "location" : undefined}
              className={"min-h-11 shrink-0 rounded-sm border px-3 text-[11px] font-semibold sm:px-5 sm:text-xs " + (destination === stop.id ? "border-[#e7d0aa] bg-[#e7d0aa] text-[#17362b]" : "border-[#c5ae88]/55 text-[#f4e9d6]")}
            >{stop.short}</button>
          ))}
          <button type="button" onClick={() => { setPanel(null); setDrawer((v) => !v); }} aria-expanded={drawer} className="min-h-11 shrink-0 rounded-sm border border-[#c5ae88]/60 px-3 text-[11px] font-semibold sm:px-5 sm:text-xs">Full menu</button>
        </div>
      </nav>
      <span className="sr-only" role="status" aria-live="polite">{issue || label}</span>
    </main>
  );
}
