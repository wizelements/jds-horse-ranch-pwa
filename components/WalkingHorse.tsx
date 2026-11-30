"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Box3, Color, MathUtils, Vector3, type Group, type Mesh } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

type HorseId = "clydesdale" | "tan";
type Selection = HorseId | "both";
type Status = "poster" | "loading" | "live" | "unavailable";

const HORSES = [
  { id: "clydesdale" as const, name: "The Clydesdale", path: "/models/low_poly_clydesdale_h.glb", x: -1.45, index: "01", summary: "Study the distinctive shape and detail of Evan’s Clydesdale model." },
  { id: "tan" as const, name: "The tan horse", path: "/models/low_poly_tan_horse.glb", x: 1.45, index: "02", summary: "Take a closer look at the warm tones and form of Evan’s tan horse model." },
];

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function PastureCamera({ selected, angle, zoom }: { selected: Selection; angle: number; zoom: number }) {
  const { camera, size } = useThree();
  const focal = useRef(new Vector3(0, 1, 0));
  const position = useRef(new Vector3());
  const desired = useRef(new Vector3());
  useFrame((_, delta) => {
    const aspect = size.width / Math.max(size.height, 1);
    const distance = Math.max(8.7, 8.1 / Math.max(0.75, aspect)) / zoom;
    const radians = angle * Math.PI / 180;
    const targetX = selected === "both" ? 0 : selected === "clydesdale" ? -1.32 : 1.32;
    const alpha = 1 - Math.exp(-5 * Math.min(delta, 0.06));
    desired.current.set(targetX, 1.02, 0);
    focal.current.lerp(desired.current, alpha);
    position.current.set(focal.current.x + Math.sin(radians) * distance, 2.8 / zoom, Math.cos(radians) * distance);
    camera.position.lerp(position.current, alpha);
    camera.lookAt(focal.current);
  });
  return null;
}

function HorseModel({
  horse, selected, onSelect, onReady,
}: {
  horse: typeof HORSES[number]; selected: Selection; onSelect: () => void; onReady: (path: string) => void;
}) {
  const gltf = useLoader(GLTFLoader, horse.path);
  const root = useRef<Group>(null);
  const notified = useRef(false);
  const { model, scale, position } = useMemo(() => {
    const model = clone(gltf.scene);
    model.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(model);
    const height = Math.max(bounds.getSize(new Vector3()).y, 0.1);
    const center = bounds.getCenter(new Vector3());
    const scale = 1.78 / height;
    model.traverse((object) => {
      if ("isMesh" in object && object.isMesh) {
        const mesh = object as Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = false;
      }
    });
    return { model, scale, position: [-center.x * scale, -bounds.min.y * scale, -center.z * scale] as [number, number, number] };
  }, [gltf]);
  useFrame((_, delta) => {
    if (root.current) {
      const focus = selected === horse.id ? 1.018 : 1;
      const current = root.current.scale.x;
      root.current.scale.setScalar(MathUtils.damp(current, focus, 3, delta));
    }
    if (!notified.current && model.children.length) {
      notified.current = true;
      onReady(horse.path);
    }
  });
  return (
    <group ref={root} position={[horse.x, 0, 0]} onClick={(event) => { event.stopPropagation(); onSelect(); }}>
      {selected === horse.id && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.028, 0]}>
          <ringGeometry args={[0.99, 1.045, 64]} />
          <meshBasicMaterial color="#dfc08b" transparent opacity={0.94} />
        </mesh>
      )}
      <group position={position} scale={scale}><primitive object={model} /></group>
    </group>
  );
}

function PastureGround() {
  return (
    <>
      <hemisphereLight args={["#fff0cf", "#4b6648", 2.15]} />
      <directionalLight position={[4, 9, 5]} intensity={3.2} color="#f9dbab" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-normalBias={0.04} />
      <directionalLight position={[-4, 3, -5]} intensity={1.25} color="#b9ded0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.035, 0]} receiveShadow>
        <circleGeometry args={[5.8, 96]} />
        <meshStandardMaterial color="#627d58" roughness={0.98} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.055, 0]}>
        <ringGeometry args={[5.7, 6.6, 96]} />
        <meshStandardMaterial color="#475b43" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.075, 0]}>
        <planeGeometry args={[150, 150]} />
        <meshStandardMaterial color="#314b3f" roughness={1} />
      </mesh>
      {[-5.2, -3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9, 5.2].map((x, index) => (
        <group key={index}>
          <mesh position={[x, 0.47, -3.8]} castShadow>
            <boxGeometry args={[0.105, 0.98, 0.105]} />
            <meshStandardMaterial color="#b89c77" roughness={0.93} />
          </mesh>
          {index < 8 && [0.32, 0.71].map((y) => (
            <mesh key={y} position={[x + 0.65, y, -3.8]}>
              <boxGeometry args={[1.3, 0.065, 0.055]} />
              <meshStandardMaterial color="#b89c77" roughness={0.93} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

export default function WalkingHorse() {
  const host = useRef<HTMLElement>(null);
  const loaded = useRef(new Set<string>());
  const [selected, setSelected] = useState<Selection>("both");
  const [status, setStatus] = useState<Status>("poster");
  const [visible, setVisible] = useState(false);
  const [started, setStarted] = useState(false);
  const [angle, setAngle] = useState(26);
  const [zoom, setZoom] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [reducedMotion, setReducedMotion] = useState(false);
  const selectedHorse = HORSES.find((horse) => horse.id === selected);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (!host.current) return;
    if (!("IntersectionObserver" in window)) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "140px" });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { if (visible && !reducedMotion) setStarted(true); }, [visible, reducedMotion]);
  useEffect(() => {
    if (!started || status === "live" || status === "unavailable") return;
    if (status === "poster") { setStatus("loading"); return; }
    const timeout = setTimeout(() => {
      setError("3D graphics could not finish initializing.");
      setStatus("unavailable");
    }, 45000);
    return () => clearTimeout(timeout);
  }, [started, status, attempt]);

  const fail = () => {
    setError("The 3D model or graphics renderer could not load.");
    setStatus("unavailable");
  };
  const retry = () => {
    HORSES.forEach((horse) => useLoader.clear(GLTFLoader, horse.path));
    loaded.current.clear();
    setError("");
    setStatus("loading");
    setStarted(true);
    setAttempt((value) => value + 1);
  };
  const onReady = (path: string) => {
    loaded.current.add(path);
    if (loaded.current.size === HORSES.length) {
      setError("");
      setStatus("live");
    }
  };
  const live = status === "live";
  const mount = started && status !== "unavailable";
  const reset = () => { setSelected("both"); setAngle(26); setZoom(1); };

  return (
    <section ref={host} id="ranch-walking-horse" aria-labelledby="pasture-heading" className="relative overflow-hidden bg-[#112b22] text-[#f8f1e4]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_0%,#284b37_0%,transparent_55%)]" />
      <div className="wrap-wide relative py-12 sm:py-16 lg:py-20">
        <header className="mb-9 max-w-3xl lg:mb-12">
          <div className="mb-5 flex items-center gap-4"><span className="h-px w-10 bg-[#d6b784]" /><p className="text-[11px] font-bold uppercase tracking-[.24em] text-[#e6c69a]">The interactive pasture · JD&apos;s Horse Ranch</p></div>
          <h2 id="pasture-heading" className="font-editorial text-[clamp(2.8rem,5vw,5.8rem)] leading-[1.04] tracking-[-.045em]">Explore the pasture.<br /><em className="text-[#e6c69a]">Find your next adventure.</em></h2>
          <p className="mt-6 max-w-2xl text-[15px] leading-8 text-[#d7e0d4]">Meet two original 3D horse models, explore the experiences JD offers, and start planning your visit. Your next ride begins with a conversation.</p>
        </header>
        <div className="grid gap-7 lg:grid-cols-[.72fr_1.28fr] lg:items-stretch lg:gap-8">
          <div className="flex flex-col border border-[#cfb58f]/25 bg-[#153329]/80 p-6 sm:p-8">
            <div className="flex items-end justify-between gap-4 border-b border-[#e2c79f]/25 pb-5">
              <div><p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#cbb18a]">Your ranch guide</p><h3 className="font-editorial mt-2 text-[29px] leading-tight">Choose your path</h3></div>
              <span aria-hidden="true" className="font-editorial text-3xl text-[#cbb18a]">↗</span>
            </div>
            <nav aria-label="Explore JD's Horse Ranch" className="mt-3">
              <p className="py-3 text-[10px] font-bold uppercase tracking-[.2em] text-[#cbb18a]">Meet the horses · Interactive 3D</p>
              {HORSES.map((horse) => (
                <button
                  key={horse.id}
                  type="button"
                  aria-pressed={selected === horse.id}
                  onClick={() => setSelected(horse.id)}
                  className={"group flex min-h-[66px] w-full items-center gap-4 border-b border-white/15 px-2 py-3 text-left transition-colors hover:bg-white/10 focus-visible:bg-white/10 " + (selected === horse.id ? "bg-[#d4bb92]/15" : "")}
                >
                  <span className="text-[11px] font-bold tracking-widest text-[#d7b88b]">{horse.index}</span>
                  <span className="flex-1 font-editorial text-xl">{horse.name}</span>
                  <span aria-hidden="true" className="text-lg text-[#e5cb9e]">↗</span>
                </button>
              ))}
              <button type="button" aria-pressed={selected === "both"} onClick={() => setSelected("both")} className={"mt-3 min-h-10 w-full border px-4 text-left text-[11px] font-semibold uppercase tracking-[.12em] " + (selected === "both" ? "border-[#e5cb9e] bg-[#e5cb9e] text-[#17362a]" : "border-[#bda987]/55 text-[#e9d9c2] hover:bg-white/10")}>View both horses</button>
              <p className="pb-2 pt-7 text-[10px] font-bold uppercase tracking-[.2em] text-[#cbb18a]">Explore the ranch</p>
              <a href="#experiences" className="group flex min-h-[66px] items-center gap-4 border-b border-white/15 px-2 py-3 transition-colors hover:bg-white/10"><span className="text-[11px] font-bold tracking-widest text-[#d7b88b]">03</span><span className="flex-1 font-editorial text-xl">Riding experiences</span><span aria-hidden="true" className="text-lg text-[#e5cb9e]">↗</span></a>
              <a href="#plan-visit" className="group flex min-h-[66px] items-center gap-4 border-b border-white/15 px-2 py-3 transition-colors hover:bg-white/10"><span className="text-[11px] font-bold tracking-widest text-[#d7b88b]">04</span><span className="flex-1 font-editorial text-xl">Plan your visit</span><span aria-hidden="true" className="text-lg text-[#e5cb9e]">↗</span></a>
            </nav>
            <div className="mt-auto pt-8">
              <a href="tel:+14049812361" aria-label="Call JD's Horse Ranch at 404 981 2361" className="flex min-h-[58px] items-center justify-between gap-3 bg-[#e9d3ad] px-5 py-4 text-xs font-bold uppercase tracking-[.14em] text-[#17352a] transition-colors hover:bg-white">Call JD · (404) 981-2361 <span aria-hidden="true" className="text-xl">↗</span></a>
              <p className="mt-4 text-xs leading-6 text-[#ced9cb]">Riding lessons, guided trail rides, and special occasions are discussed directly with JD. Visits are by appointment only.</p>
            </div>
          </div>
          <div className="flex min-w-0 flex-col overflow-hidden border border-[#ceb590]/35 bg-[#294536] shadow-[0_28px_65px_-36px_rgba(0,0,0,.6)]">
            <div className="relative isolate h-[345px] overflow-hidden bg-[radial-gradient(ellipse_at_55%_15%,#8fa185_0%,#506c57_55%,#234338_100%)] sm:h-[435px] lg:min-h-[590px] lg:flex-1">
              {!live && (
                <div className="absolute inset-0 flex items-center justify-center p-8">
                  <div role="status" className="max-w-xs border border-[#f1d9ac]/45 bg-[#17372b]/85 p-6 text-center">
                    <span className="text-[10px] font-bold uppercase tracking-[.2em] text-[#e3c393]">{status === "unavailable" ? "Pasture guide available" : "Your 3D pasture"}</span>
                    <p className="font-editorial mt-3 text-2xl">{status === "unavailable" ? "The 3D view is unavailable." : "Preparing the horses…"}</p>
                    <p className="mt-3 text-xs leading-6 text-[#e2e9dc]">{status === "unavailable" ? "The navigation and call links still work. Please retry the original models." : "Loading Evan’s original Clydesdale and tan-horse models."}</p>
                    {(status === "unavailable" || (reducedMotion && !started)) && <button type="button" onClick={retry} className="mt-5 min-h-11 border border-[#efdab6] px-5 text-[11px] font-bold uppercase tracking-widest">{status === "unavailable" ? "Retry 3D view" : "Enter the 3D pasture"}</button>}
                  </div>
                </div>
              )}
              {mount && (
                <div className="absolute inset-0" style={{ opacity: live ? 1 : 0 }}>
                  <SceneBoundary key={attempt} onError={fail}>
                    <Canvas
                      shadows
                      dpr={[1, 1.4]}
                      camera={{ position: [4.5, 3, 9], fov: 42, near: 0.1, far: 120 }}
                      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
                      frameloop={visible ? "always" : "demand"}
                      fallback={<span />}
                      onCreated={({ gl, scene }) => {
                        scene.background = new Color("#66816a");
                        gl.domElement.addEventListener("webglcontextlost", (event) => { event.preventDefault(); fail(); }, { once: true });
                      }}
                    >
                      <PastureCamera selected={selected} angle={angle} zoom={zoom} />
                      <PastureGround />
                      <Suspense fallback={null}>
                        {HORSES.map((horse) => <HorseModel key={horse.id} horse={horse} selected={selected} onSelect={() => setSelected(horse.id)} onReady={onReady} />)}
                      </Suspense>
                    </Canvas>
                  </SceneBoundary>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-[#10271e]/90 to-transparent px-5 py-5 sm:px-7">
                <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#f1dfbd]">The virtual paddock</p><p className="mt-1 text-xs text-white/80">Two original Meshy 3D models</p></div>
                <span role="status" data-render-status={status} className="border border-white/40 bg-[#132c23]/70 px-3 py-2 text-[10px] font-bold uppercase tracking-[.12em]">{live ? "3D active" : status === "loading" ? "Loading 3D" : status === "unavailable" ? "3D offline" : "3D preview"}</span>
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#12281f]/95 via-[#12281f]/70 to-transparent px-5 pb-6 pt-16 sm:px-7">
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#e9cfa2]">{selectedHorse ? "In focus · " + selectedHorse.index : "The collection · 01 / 02"}</p>
                <h3 aria-live="polite" className="font-editorial mt-2 text-[clamp(1.8rem,3vw,2.8rem)] leading-tight">{selectedHorse ? selectedHorse.name : "Two horses. One pasture."}</h3>
                <p className="mt-2 max-w-md text-xs leading-5 text-[#e0e8db]">{selectedHorse ? selectedHorse.summary : "Select a horse from the guide or tap its 3D model to explore it."}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d0b58e]/25 bg-[#183429] px-4 py-3 sm:px-6">
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#e0c9a4]">Look around the pasture</p>
              <div className="flex flex-wrap gap-2" aria-label="3D view controls">
                <button type="button" title="Rotate left" aria-label="Rotate camera left" disabled={!live} onClick={() => setAngle((value) => value - 30)} className="min-h-11 min-w-11 border border-[#cbb18a]/45 text-lg disabled:opacity-40">↶</button>
                <button type="button" title="Rotate right" aria-label="Rotate camera right" disabled={!live} onClick={() => setAngle((value) => value + 30)} className="min-h-11 min-w-11 border border-[#cbb18a]/45 text-lg disabled:opacity-40">↷</button>
                <button type="button" title="Zoom in" aria-label="Zoom camera in" disabled={!live} onClick={() => setZoom((value) => MathUtils.clamp(value + 0.14, 0.85, 1.4))} className="min-h-11 min-w-11 border border-[#cbb18a]/45 text-lg disabled:opacity-40">＋</button>
                <button type="button" title="Zoom out" aria-label="Zoom camera out" disabled={!live} onClick={() => setZoom((value) => MathUtils.clamp(value - 0.14, 0.85, 1.4))} className="min-h-11 min-w-11 border border-[#cbb18a]/45 text-lg disabled:opacity-40">−</button>
                <button type="button" disabled={!live} onClick={reset} className="min-h-11 border border-[#cbb18a]/45 px-3 text-[11px] font-bold uppercase tracking-widest disabled:opacity-40">Reset</button>
              </div>
            </div>
            <p className="border-t border-[#d0b58e]/20 bg-[#183429] px-4 py-3 text-[11px] leading-5 text-[#dfdecf] sm:px-6">{error ? error + " " : ""}These are original textured Meshy models, not live animals or confirmed ride assignments. They do not contain skeletal walking animations. Contact JD about horse availability and booking.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
