"use client";
import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { AnimationMixer, Box3, Color, MathUtils, Vector3, type Group } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

type Motion = "Walk" | "Idle" | "Trot";
type Status = "poster" | "loading" | "live" | "unavailable";

class SceneBoundary extends Component<{children:ReactNode;onError:()=>void},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(){this.props.onError();}
  render(){return this.state.failed?null:this.props.children;}
}
function Camera({angle,zoom}:{angle:number;zoom:number}) {
  const {camera,size}=useThree();
  useFrame((_,delta)=>{
    const aspect=size.width/Math.max(1,size.height);
    const distance=Math.max(6.8,5.9/Math.max(.72,aspect))/zoom;
    const a=angle*Math.PI/180;
    const target=new Vector3(Math.sin(a)*distance,2.65/zoom,Math.cos(a)*distance);
    camera.position.lerp(target,1-Math.exp(-6*delta));
    camera.lookAt(0,1.02,0);
  });
  return null;
}
function Horse({motion,paused,onLive}:{motion:Motion;paused:boolean;onLive:()=>void}) {
  const gltf=useLoader(GLTFLoader,"/models/bay-horse.glb");
  const root=useRef<Group>(null), route=useRef(.7), confirmed=useRef(false);
  const {scene,mixer,scale,offset}=useMemo(()=>{
    const scene=clone(gltf.scene);
    scene.updateMatrixWorld(true);
    const box=new Box3().setFromObject(scene);
    const size=box.getSize(new Vector3()),center=box.getCenter(new Vector3());
    const scale=2.25/Math.max(.1,size.y);
    scene.traverse(obj=>{if("isMesh" in obj){obj.castShadow=true;obj.receiveShadow=false;}});
    return {scene,mixer:new AnimationMixer(scene),scale,offset:[-center.x*scale,-box.min.y*scale,-center.z*scale] as [number,number,number]};
  },[gltf]);
  const current=useRef<ReturnType<AnimationMixer["clipAction"]>|null>(null);
  useEffect(()=>{
    const clip=gltf.animations.find(c=>c.name.toLowerCase()===motion.toLowerCase());
    if(!clip)throw new Error("Required horse animation missing: "+motion);
    const next=mixer.clipAction(clip);
    next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
    if(current.current&&current.current!==next)current.current.crossFadeTo(next,.35,false);
    current.current=next;
  },[gltf,mixer,motion]);
  useEffect(()=>()=>{mixer.stopAllAction();mixer.uncacheRoot(scene);},[mixer,scene]);
  useFrame(({gl,scene:world,camera},delta)=>{
    const dt=Math.min(delta,.05);
    if(!paused){
      mixer.update(dt);
      if(motion!=="Idle")route.current+=dt*(motion==="Trot"?.56:.27);
    }
    const a=route.current;
    if(root.current){
      root.current.position.set(1.72*Math.sin(a),0,.7*Math.cos(a));
      const target=Math.atan2(1.72*Math.cos(a),-.7*Math.sin(a));
      const currentYaw=root.current.rotation.y;
      root.current.rotation.y=currentYaw+Math.atan2(Math.sin(target-currentYaw),Math.cos(target-currentYaw))*Math.min(1,dt*7);
    }
    gl.render(world,camera);
    if(!confirmed.current && gl.info.render.triangles>0 && current.current?.isRunning()){confirmed.current=true;onLive();}
  },1);
  return <group ref={root}><group position={offset} scale={scale}><primitive object={scene}/></group></group>;
}
function Arena(){
  return <>
    <hemisphereLight args={["#fff4dc","#46513a",2.0]}/>
    <directionalLight position={[4,7,4]} intensity={3.1} color="#ffe4bd" castShadow shadow-mapSize={[1024,1024]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={5} shadow-camera-bottom={-5} shadow-normalBias={.035}/>
    <directionalLight position={[-5,2,-4]} intensity={1.2} color="#bacdbb"/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.035,0]} receiveShadow><circleGeometry args={[4.15,80]}/><meshStandardMaterial color="#938065" roughness={.95}/></mesh>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.042,0]} receiveShadow><ringGeometry args={[4.14,4.5,80]}/><meshStandardMaterial color="#6b7953" roughness={1}/></mesh>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.05,0]} receiveShadow><planeGeometry args={[200,200]}/><meshStandardMaterial color="#263f32" roughness={1}/></mesh>
    {Array.from({length:13},(_,i)=>{
      const angle=Math.PI+i*Math.PI/12;
      const next=angle+Math.PI/12;
      const x=4.35*Math.cos(angle),z=4.35*Math.sin(angle);
      const nx=4.35*Math.cos(next),nz=4.35*Math.sin(next);
      return <group key={i}><mesh position={[x,.43,z]} castShadow><boxGeometry args={[.10,.92,.10]}/><meshStandardMaterial color="#b69a73" roughness={.9}/></mesh>{i<12&&[.26,.65].map(y=><mesh key={y} position={[(x+nx)/2,y,(z+nz)/2]} rotation={[0,-Math.atan2(nz-z,nx-x),0]}><boxGeometry args={[Math.hypot(nx-x,nz-z),.07,.055]}/><meshStandardMaterial color="#a68d6a" roughness={.9}/></mesh>)}</group>;
    })}
  </>;
}
export default function WalkingHorse(){
  const host=useRef<HTMLDivElement>(null);
  const [status,setStatus]=useState<Status>("poster"),[enabled,setEnabled]=useState(false),[visible,setVisible]=useState(false),[started,setStarted]=useState(false),[paused,setPaused]=useState(false),[motion,setMotion]=useState<Motion>("Walk"),[angle,setAngle]=useState(15),[zoom,setZoom]=useState(1),[attempt,setAttempt]=useState(0),[reason,setReason]=useState("");
  useEffect(()=>{
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>{setEnabled(true);setPaused(media.matches);};
    sync();media.addEventListener("change",sync);
    return()=>media.removeEventListener("change",sync);
  },[]);
  useEffect(()=>{
    if(!host.current)return;
    if(!("IntersectionObserver" in window)){setVisible(true);return;}
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{rootMargin:"100px"});
    observer.observe(host.current);return()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if(enabled&&visible)setStarted(true);
  },[enabled,visible]);
  useEffect(()=>{
    if(!started||status==="live"||status==="unavailable")return;
    if(status==="poster"){setStatus("loading");return;}
    const timer=setTimeout(()=>{setReason("The model or graphics context did not initialize.");setStatus("unavailable");},45000);
    return()=>clearTimeout(timer);
  },[started,status,attempt]);
  const fail=()=>{setReason("The browser could not initialize or maintain the 3D graphics context.");setStatus("unavailable");};
  const retry=()=>{useLoader.clear(GLTFLoader,"/models/bay-horse.glb");setReason("");setStatus("loading");setEnabled(true);setStarted(true);setAttempt(a=>a+1);};
  const mount=enabled&&started&&status!=="unavailable";
  const live=mount&&status==="live";
  return <section ref={host} id="ranch-walking-horse" aria-label="Interactive 3D horse experience" className="relative overflow-hidden border-y border-[#bda27b]/30 bg-[#132820] text-[#f5e8d2]">
    <div className="wrap-wide grid gap-5 py-6 lg:grid-cols-[.7fr_1.3fr] lg:items-center lg:gap-10 lg:py-8">
      <div className="relative z-10">
        <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-[#c8ae85]">The ranch experience · Interactive</p>
        <h2 className="font-editorial mt-2 text-3xl leading-tight sm:text-4xl">Meet the spirit<br className="hidden lg:block"/> of the ranch.</h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-[#e6dfd1]/85">Watch a horse explore the paddock, change its gait, or turn the view to appreciate every detail.</p>
        <a href="#experiences" className="mt-3 inline-flex border-b border-[#c8ae85] pb-1 text-[11px] font-semibold uppercase tracking-widest text-[#f0ddbb]">Explore real rides</a>
      </div>
      <div className="relative overflow-hidden rounded-sm border border-[#bda27b]/40 bg-[#233c30]">
        <div className="relative isolate h-[285px] sm:h-[350px] lg:h-[380px] overflow-hidden" style={{background:"radial-gradient(ellipse at 55% 20%,#687359,#233d30 65%,#14291f)"}}>
          {!live&&<div className="absolute inset-0 flex items-center justify-center p-5">
            <Image src="/models/bay-horse.webp" alt="Rendered preview of the bay horse 3D model" width={800} height={500} unoptimized className="h-full w-full object-contain drop-shadow-2xl"/>
          </div>}
          {mount&&<div className="absolute inset-0" style={{opacity:live?1:0}}>
            <SceneBoundary key={attempt} onError={fail}>
              <Canvas shadows dpr={[1,1.25]} camera={{position:[2,3,8],fov:42,near:.1,far:120}} gl={{antialias:true,alpha:false,powerPreference:"high-performance"}} frameloop={visible?"always":"demand"} fallback={<span/>} onCreated={({gl,scene})=>{scene.background=new Color("#4c5c45");gl.domElement.addEventListener("webglcontextlost",fail,{once:true});}}>
                <Camera angle={angle} zoom={zoom}/>
                <Arena/>
                <Suspense fallback={null}><Horse motion={motion} paused={paused} onLive={()=>{setReason("");setStatus("live");}}/></Suspense>
              </Canvas>
            </SceneBoundary>
          </div>}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between gap-2 bg-gradient-to-b from-[#10251d]/85 to-transparent p-3">
            <span className="text-[10px] font-semibold uppercase tracking-widest">Bay horse · Virtual paddock</span>
            <span role="status" data-render-status={status} className="text-[10px] text-[#f1dcb6]">{live?"Live 3D":status==="loading"?"Loading 3D…":status==="unavailable"?"3D unavailable · Model preview":"Model preview"}</span>
          </div>
          {!live&&status!=="loading"&&<button type="button" onClick={retry} className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap border border-[#ead3a8] bg-[#14291f] px-4 py-2 text-xs font-semibold">{status==="unavailable"?"Retry interactive 3D":"Launch interactive 3D"}</button>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#bda27b]/30 bg-[#172d23] p-3">
          <div className="flex flex-wrap items-center gap-1" aria-label="Horse gait">
            {(["Walk","Idle","Trot"] as Motion[]).map(m=><button key={m} type="button" aria-pressed={motion===m} disabled={!live} onClick={()=>{setMotion(m);setPaused(false);}} className={`min-h-9 px-3 text-xs font-semibold disabled:opacity-40 ${motion===m?"bg-[#e7cfaa] text-[#172d23]":"border border-[#bda27b]/40 text-[#e7cfaa]"}`}>{m}</button>)}
          </div>
          <div className="flex items-center gap-1" aria-label="View controls">
            {[[ "↶","Rotate left",()=>setAngle(a=>a-35)],["↷","Rotate right",()=>setAngle(a=>a+35)],["＋","Zoom in",()=>setZoom(z=>MathUtils.clamp(z+.12,.85,1.35))],["−","Zoom out",()=>setZoom(z=>MathUtils.clamp(z-.12,.85,1.35))],[paused?"▶":"Ⅱ",paused?"Resume":"Pause",()=>setPaused(p=>!p)]].map(([label,description,action])=><button key={String(description)} type="button" title={String(description)} aria-label={String(description)} disabled={!live} onClick={action as ()=>void} className="min-h-9 min-w-9 border border-[#bda27b]/40 px-2 text-sm disabled:opacity-40">{String(label)}</button>)}
          </div>
        </div>
        {reason&&<p role="alert" className="px-3 pb-2 text-xs text-[#e7cfaa]">{reason} The image is a preview, not a live 3D scene.</p>}
        <p className="px-3 pb-2 text-[10px] text-[#d8c9b0]">Virtual model: <a href="https://vinish.dev/free-3d-models/horses" className="underline" target="_blank" rel="noreferrer">Bay Horse by vinish.dev</a> · <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Not a photo of JD&apos;s horses.</p>
      </div>
    </div>
  </section>;
}
