"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";

const coat = "#8a4d32", dark = "#30221e", hoof = "#282723";
function Oval({position,scale,color=coat,rotation=[0,0,0]}:{position:[number,number,number];scale:[number,number,number];color?:string;rotation?:[number,number,number]}) {
  return <mesh position={position} scale={scale} rotation={rotation}><sphereGeometry args={[1,16,12]}/><meshStandardMaterial color={color} roughness={0.9}/></mesh>;
}
function Horse() {
  const root=useRef<Group>(null), body=useRef<Group>(null), tail=useRef<Group>(null), head=useRef<Group>(null);
  const legs=useRef<(Group|null)[]>([]), knees=useRef<(Group|null)[]>([]);
  useFrame(({clock})=>{
    const t=clock.elapsedTime, phase=t*2.6, travel=t*.29;
    if(root.current) {
      root.current.position.set(2.5*Math.sin(travel),0,0.52*Math.cos(travel));
      root.current.rotation.y=Math.atan2(0.52*Math.sin(travel),2.5*Math.cos(travel));
    }
    if(body.current) body.current.position.y=0.025*Math.sin(phase*2);
    if(head.current) head.current.rotation.z=.045*Math.sin(phase);
    if(tail.current) tail.current.rotation.x=.2*Math.sin(phase*.6);
    [0,Math.PI,Math.PI/2,Math.PI*1.5].forEach((offset,i)=>{
      const a=phase+offset;
      if(legs.current[i]) legs.current[i]!.rotation.z=.29*Math.sin(a);
      if(knees.current[i]) knees.current[i]!.rotation.z=-.40*Math.max(0,Math.cos(a));
    });
  });
  return <group ref={root}><group ref={body}>
    <Oval position={[0,1.35,0]} scale={[.79,.42,.33]}/>
    <Oval position={[-.56,1.35,0]} scale={[.39,.44,.32]}/>
    <Oval position={[.55,1.4,0]} scale={[.34,.46,.31]}/>
    <Oval position={[.75,1.73,0]} scale={[.26,.57,.23]} rotation={[0,0,-.45]}/>
    <Oval position={[.58,1.87,0]} scale={[.11,.44,.24]} color={dark} rotation={[0,0,-.45]}/>
    <group ref={head} position={[.97,2.08,0]}>
      <Oval position={[0,0,0]} scale={[.35,.22,.19]} rotation={[0,0,-.3]}/>
      <Oval position={[.23,-.12,0]} scale={[.24,.16,.16]} color="#ad7959" rotation={[0,0,-.45]}/>
      {[-1,1].map(s=><group key={s}><Oval position={[-.13,.24,s*.105]} scale={[.065,.17,.055]} rotation={[0,0,-.2]}/><Oval position={[.01,.045,s*.174]} scale={[.045,.045,.022]} color={dark}/><Oval position={[.36,-.14,s*.103]} scale={[.033,.027,.025]} color={dark}/></group>)}
    </group>
    <group ref={tail} position={[-.81,1.49,0]}><Oval position={[-.15,-.36,0]} scale={[.13,.49,.12]} color={dark} rotation={[0,0,-.35]}/></group>
    {[[.49,.22],[.49,-.22],[-.53,.22],[-.53,-.22]].map(([x,z],i)=>
      <group key={i} position={[x,1.28,z]} ref={el=>{legs.current[i]=el;}}>
        <Oval position={[0,-.28,0]} scale={[.12,.36,.105]}/>
        <group position={[0,-.57,0]} ref={el=>{knees.current[i]=el;}}>
          <Oval position={[0,-.29,0]} scale={[.064,.30,.063]} color={coat}/>
          <Oval position={[.025,-.59,0]} scale={[.11,.085,.09]} color={hoof}/>
        </group>
      </group>)}
  </group></group>;
}
export default function WalkingHorse() {
  const host=useRef<HTMLDivElement>(null);
  const [enabled,setEnabled]=useState(false),[visible,setVisible]=useState(false),[paused,setPaused]=useState(false);
  useEffect(()=>{
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>{ if(media.matches){setEnabled(false);return;} try{const c=document.createElement("canvas");const gl=c.getContext("webgl2");setEnabled(Boolean(gl));gl?.getExtension("WEBGL_lose_context")?.loseContext();}catch{setEnabled(false);} };
    sync(); media.addEventListener("change",sync);
    return ()=>media.removeEventListener("change",sync);
  },[]);
  useEffect(()=>{
    if(!enabled||!host.current)return;
    const node=host.current;
    if(!("IntersectionObserver" in window)){setVisible(true);return;}
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting));
    observer.observe(node);return()=>observer.disconnect();
  },[enabled]);
  return <div ref={host} className="relative overflow-hidden bg-[#10231e] text-[#e6cfa9]" style={{height:enabled? "clamp(115px, 20vw, 205px)":0}} hidden={!enabled}>
    {enabled&&visible&&<div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <Canvas orthographic camera={{position:[0,3.5,9],zoom:48}} dpr={[1,1.5]} frameloop={paused?"demand":"always"} gl={{alpha:true,antialias:true}} fallback={null}>
        <ambientLight intensity={1.5}/><directionalLight position={[4,7,5]} intensity={2.2}/>
        <Horse/>
      </Canvas>
    </div>}
    {enabled&&<button type="button" onClick={()=>setPaused(p=>!p)} className="absolute bottom-2 right-4 rounded border border-[#bda27b]/60 px-2 py-1 text-[10px] focus-visible:outline focus-visible:outline-2" aria-label={paused?"Resume horse animation":"Pause horse animation"}>{paused?"Resume motion":"Pause motion"}</button>}
  </div>;
}
