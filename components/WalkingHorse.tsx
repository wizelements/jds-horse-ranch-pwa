"use client";

import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";

const coat = "#8a4d32", dark = "#30221e", hoof = "#282723";
function Oval({position,scale,color=coat,rotation=[0,0,0]}:{position:[number,number,number];scale:[number,number,number];color?:string;rotation?:[number,number,number]}) {
  return <mesh position={position} scale={scale} rotation={rotation}><sphereGeometry args={[1,16,12]}/><meshStandardMaterial color={color} roughness={0.9}/></mesh>;
}
function Horse({onRendered}:{onRendered:()=>void}) {
  const { viewport }=useThree();
  const signaled=useRef(false), elapsed=useRef(0);
  const root=useRef<Group>(null), body=useRef<Group>(null), tail=useRef<Group>(null), head=useRef<Group>(null);
  const legs=useRef<(Group|null)[]>([]), knees=useRef<(Group|null)[]>([]);
  useFrame((_,delta)=>{
    elapsed.current+=Math.min(delta,.05);
    const t=elapsed.current, phase=t*3.8, travel=t*.42;
    const span=Math.max(.25,Math.min(4,viewport.width/2-1.55));
    if(!signaled.current){signaled.current=true;onRendered();}
    if(root.current) {
      root.current.position.set(span*Math.sin(travel),0,0.52*Math.cos(travel));
      root.current.rotation.y=Math.atan2(0.52*Math.sin(travel),span*Math.cos(travel));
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
class RenderGuard extends Component<{children:ReactNode;onFailure:()=>void},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(){this.props.onFailure();}
  render(){return this.state.failed?null:this.props.children;}
}
function FallbackHorse({paused}:{paused:boolean}) {
  return <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
    <style>{`
      @keyframes ranch-roam {0%{left:2%;transform:scaleX(1)}48%{left:calc(98% - 150px);transform:scaleX(1)}50%{left:calc(98% - 150px);transform:scaleX(-1)}98%{left:2%;transform:scaleX(-1)}100%{left:2%;transform:scaleX(1)}}
      @keyframes ranch-stride{0%,100%{transform:rotate(-13deg)}50%{transform:rotate(13deg)}}
      .ranch-horse-roam{position:absolute;bottom:18px;width:150px;height:108px;left:2%;animation:ranch-roam 16s linear infinite}
      .ranch-horse-leg{animation:ranch-stride .85s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 0%}
      .ranch-horse-paused,.ranch-horse-paused .ranch-horse-leg{animation-play-state:paused}
      @media(prefers-reduced-motion:reduce){.ranch-horse-roam,.ranch-horse-leg{animation:none!important}.ranch-horse-roam{left:calc(50% - 75px)}}
    `}</style>
    <div className={`ranch-horse-roam ${paused?"ranch-horse-paused":""}`}>
      <svg viewBox="0 0 180 130" width="150" height="108">
        <ellipse cx="88" cy="123" rx="55" ry="4" fill="#000" opacity=".2"/>
        <g fill="#67402d" stroke="#38251d" strokeWidth="1.3" strokeLinejoin="round">
          <path className="ranch-horse-leg" style={{animationDelay:"-.42s"}} d="M45 62 Q39 82 49 93 L47 117 55 117 59 91 55 66Z"/>
          <path className="ranch-horse-leg" style={{animationDelay:"-.2s"}} d="M111 65 L108 88 114 117 122 117 119 88 124 64Z"/>
        </g>
        <path d="M30 50 Q14 53 11 78 Q9 93 3 99 Q24 96 25 76 L36 58Z" fill="#30221e"/>
        <path d="M30 48 Q38 32 64 40 Q83 46 106 37 L120 22 129 10 Q137 7 143 16 L153 26 165 31 Q171 39 162 43 L144 41 132 39 126 65 Q119 80 102 78 L65 74 Q40 81 29 68 Q24 58 30 48Z" fill="#b3784c" stroke="#593b29" strokeWidth="1.6"/>
        <path d="M114 38 Q121 11 132 9 L137 16 Q126 17 125 32 L119 44Z" fill="#38271f"/>
        <path d="M131 14 L126 2 Q134 0 137 11 M142 15 L146 3 Q150 4 148 16" fill="#9d6240" stroke="#593b29" strokeWidth="1.4"/>
        <path d="M145 32 L166 33 Q171 39 163 43 L148 40Z" fill="#c99873"/>
        <circle cx="147" cy="24" r="2.1" fill="#211a15"/><circle cx="162" cy="35" r="1.5" fill="#211a15"/>
        <g fill="#a36642" stroke="#593b29" strokeWidth="1.3" strokeLinejoin="round">
          <path className="ranch-horse-leg" d="M39 62 Q31 79 40 90 L35 118 45 118 52 91 51 68Z"/>
          <path className="ranch-horse-leg" style={{animationDelay:"-.63s"}} d="M105 67 L99 87 104 118 114 118 110 86 118 66Z"/>
        </g>
        <path d="M35 116 L45 116 45 121 34 121Z M103 116 L114 116 115 121 103 121Z" fill="#332b25"/>
      </svg>
    </div>
  </div>;
}
export default function WalkingHorse() {
  const host=useRef<HTMLDivElement>(null);
  const [enabled,setEnabled]=useState(false),[visible,setVisible]=useState(false),[paused,setPaused]=useState(false),[rendered,setRendered]=useState(false),[failed,setFailed]=useState(false);
  useEffect(()=>{
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>{setEnabled(!media.matches);setRendered(false);};
    sync();media.addEventListener("change",sync);return()=>media.removeEventListener("change",sync);
  },[]);
  useEffect(()=>{
    if(!host.current)return;
    if(!("IntersectionObserver" in window)){setVisible(true);return;}
    const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setRendered(false);});
    observer.observe(host.current);return()=>observer.disconnect();
  },[]);
  return <div ref={host} id="ranch-walking-horse" className="relative isolate overflow-hidden bg-[#17382b] text-[#f2dfbd] border-b border-[#bda27b]/30" style={{height:"clamp(150px, 22vw, 205px)"}}>
    <div className="absolute inset-x-0 bottom-7 border-b border-[#bda27b]/25" aria-hidden="true"/>
    {(!rendered||failed||!enabled)&&<FallbackHorse paused={paused}/>}
    {enabled&&visible&&!failed&&<div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{opacity:rendered?1:0}}>
      <RenderGuard onFailure={()=>{setFailed(true);setRendered(false);}}>
        <Canvas orthographic camera={{position:[0,1.25,9],zoom:49,near:.1,far:50}} dpr={[1,1.5]} frameloop={paused?"demand":"always"} gl={{alpha:true,antialias:true}} fallback={<span/>} onCreated={({gl,camera})=>{camera.lookAt(0,1.25,0);gl.domElement.addEventListener("webglcontextlost",()=>{setFailed(true);setRendered(false);},{once:true});}}>
          <ambientLight intensity={1.5}/><directionalLight position={[4,7,5]} intensity={2.2}/>
          <Horse onRendered={()=>setRendered(true)}/>
        </Canvas>
      </RenderGuard>
    </div>}
    <span className="absolute left-4 top-3 text-[10px] uppercase tracking-[.18em] font-semibold">A little ranch life</span>
    <button type="button" onClick={()=>setPaused(p=>!p)} className="absolute bottom-2 right-4 rounded border border-[#bda27b]/60 bg-[#17382b] px-2 py-1 text-[10px] focus-visible:outline focus-visible:outline-2" aria-label={paused?"Resume horse animation":"Pause horse animation"}>{paused?"Resume motion":"Pause motion"}</button>
  </div>;
}
