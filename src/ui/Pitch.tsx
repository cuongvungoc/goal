import { useEffect, useRef } from 'react';
import { effectiveOverall } from '../domain/overall';
import { FORMATIONS } from '../content/config';
import { TEMPLATE_BY_ID } from '../content/players';
import type { MatchSession, Position, Team } from '../domain/types';
export function coordinates(positions:Position[]):[number,number][] {
 const lines:Record<string,number>={GK:.09,LB:.28,CB:.25,RB:.28,CDM:.43,LM:.52,CM:.50,RM:.52,LW:.76,ST:.83,RW:.76};
 return positions.map((p,i)=>{const peers=positions.map((q,j)=>q===p?j:-1).filter(j=>j>=0),rank=peers.indexOf(i);const y=p==='LB'||p==='LM'||p==='LW'?.15:p==='RB'||p==='RM'||p==='RW'?.85:(rank+1)/(peers.length+1);return [lines[p],y];});
}
export function FormationPitch({team,selected,onSlot,disabled=false}:{team:Team;selected?:string;onSlot:(slot:number)=>void;disabled?:boolean}) {
 const pos=FORMATIONS[team.formation],coords=coordinates(pos);
 return <div className="formation-pitch" aria-label="Sân đội hình"><div className="center-line"/><div className="center-circle"/><div className="penalty left"/><div className="penalty right"/>{coords.map(([x,y],i)=>{const p=team.roster.find(p=>p.playerId===team.lineup[i])!,template=TEMPLATE_BY_ID[p.templateId];const wrong=!template.positions.includes(pos[i]);return <button key={i} disabled={disabled} className={`player-dot ${wrong?'wrong':''} ${selected===p.playerId?'selected':''}`} style={{left:`${x*100}%`,top:`${y*100}%`}} onClick={()=>onSlot(i)} aria-label={`Gán vị trí ${i+1} ${pos[i]}: ${template.name}`}><span>{pos[i]}</span><b>{template.name.split(' ').slice(-2).join(' ')}</b><small>OVR {effectiveOverall(p,pos[i])} · {Math.round(p.stamina)}% {wrong?'⚠ Sai vị trí':''}</small></button>;})}</div>;
}
export function MatchPitch({session,reduced}:{session:MatchSession;reduced:boolean}) {
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=canvas.current,ctx=el?.getContext('2d');if(!el||!ctx)return;let animation=0;const started=performance.now();
  const last=session.events.filter(e=>['CHANCE_STARTED','BUILDUP_LOST','SHOT_OFF_TARGET','SAVE','GOAL'].includes(e.type)).at(-1);
  const actorPoints=new Map<string,[number,number]>();session.teams.forEach((t,side)=>coordinates(FORMATIONS[t.formation]).forEach(([x,y],i)=>actorPoints.set(t.lineup[i],[32+(side?1-x:x)*(el.width-64),32+y*(el.height-64)])));
  function draw(time:number){if(!ctx||!el)return;const w=el.width,h=el.height,pad=32;
   ctx.fillStyle='#226146';ctx.fillRect(0,0,w,h);for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#286c4d':'#246548';ctx.fillRect(pad+i*(w-2*pad)/10,pad,(w-2*pad)/10,h-2*pad);}
   ctx.strokeStyle='#ffffff70';ctx.lineWidth=2;ctx.strokeRect(pad,pad,w-2*pad,h-2*pad);ctx.beginPath();ctx.moveTo(w/2,pad);ctx.lineTo(w/2,h-pad);ctx.stroke();ctx.beginPath();ctx.arc(w/2,h/2,57,0,Math.PI*2);ctx.stroke();ctx.strokeRect(pad,h/2-100,110,200);ctx.strokeRect(w-pad-110,h/2-100,110,200);ctx.strokeRect(pad-14,h/2-35,14,70);ctx.strokeRect(w-pad,h/2-35,14,70);
   session.teams.forEach((t,side)=>{coordinates(FORMATIONS[t.formation]).forEach(([x,y],i)=>{const px=pad+(side?1-x:x)*(w-2*pad),py=pad+y*(h-2*pad);const id=t.lineup[i],active=last?.actorIds.includes(id);ctx.fillStyle=side?'#f1b96a':'#f3f7f4';ctx.beginPath();ctx.arc(px,py,active?13:10,0,Math.PI*2);ctx.fill();ctx.fillStyle=side?'#42321f':'#18402e';ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillText(String(i+1),px,py+4);});});
   const side=last?.teamId===session.teams[1].clubId?1:0,progress=reduced?1:Math.min(1,(time-started)/550);
   const shooter=actorPoints.get(last?.actorIds[0]??'')??[w/2,h/2],passer=actorPoints.get(last?.actorIds[1]??'')??[w/2,h/2];
   const start=last?.type==='CHANCE_STARTED'||last?.type==='BUILDUP_LOST'?passer:shooter;
   const end=last?.type==='GOAL'?[side?pad:w-pad,h/2]:last?.type==='SAVE'?(actorPoints.get(last.actorIds[3])??[w/2,h/2]):last?.type==='SHOT_OFF_TARGET'?[side?pad:w-pad,h*.25]:last?.type==='BUILDUP_LOST'?(actorPoints.get(last.actorIds[2])??shooter):shooter;
   const bx=start[0]+(end[0]-start[0])*progress,by=start[1]+(end[1]-start[1])*progress-(last?.shotType==='header'?Math.sin(progress*Math.PI)*35:0);ctx.fillStyle='#fff';ctx.shadowColor='#000';ctx.shadowBlur=8;ctx.beginPath();ctx.arc(bx,by,5,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
   if(progress<1)animation=requestAnimationFrame(draw);
  }draw(started);return()=>cancelAnimationFrame(animation);
 },[session,reduced]);
 return <canvas ref={canvas} width={940} height={470} aria-label={`Sân 2D phút ${session.tick}, tỷ số ${session.score.join('–')}`} role="img"/>;
}
