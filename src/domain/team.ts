import { minimumAssignment } from './assignment';
import { CONFIG, FORMATIONS } from '../content/config';
import { TEMPLATE_BY_ID } from '../content/players';
import { ATTRS, type Attributes, type Formation, type Player, type Position, type Team } from './types';
export const clone = <T>(v:T):T => structuredClone(v);
export const clamp = (x:number,min:number,max:number):number => Math.max(min,Math.min(max,x));
export function positionFactor(p:Player,pos:Position):number { const positions=TEMPLATE_BY_ID[p.templateId].positions; return positions[0]===pos?CONFIG.position.natural:positions.includes(pos)?CONFIG.position.secondary:CONFIG.position.other; }
export function effective(p:Player,pos:Position):Attributes { const factor=positionFactor(p,pos)*(CONFIG.stamina.floor+CONFIG.stamina.scale*p.stamina/100); return Object.fromEntries(ATTRS.map(a=>[a,p.attrs[a]*factor])) as Attributes; }
export function weighted(a:Attributes,w:Partial<Record<keyof Attributes,number>>):number { return (Object.entries(w) as [keyof Attributes,number][]).reduce((s,[k,v])=>s+a[k]*v,0); }
export function role(p:Player,pos:Position):{attack:number;defense:number} {
 const w=CONFIG.weights,a=p.attrs,f=positionFactor(p,pos)*(CONFIG.stamina.floor+CONFIG.stamina.scale*p.stamina/100);
 const forward=pos==='ST'||pos==='LW'||pos==='RW',defender=pos==='LB'||pos==='CB'||pos==='RB';
 return { attack:forward?a.finishing*f*w.forwardAttack.finishing+a.dribbling*f*w.forwardAttack.dribbling+a.positioning*f*w.forwardAttack.positioning:defender?a.passing*f*w.defenderAttack.passing+a.pace*f*w.defenderAttack.pace+a.positioning*f*w.defenderAttack.positioning:a.passing*f*w.midfieldAttack.passing+a.dribbling*f*w.midfieldAttack.dribbling+a.positioning*f*w.midfieldAttack.positioning,
 defense:defender?a.tackling*f*w.defenderDefense.tackling+a.marking*f*w.defenderDefense.marking+a.positioning*f*w.defenderDefense.positioning:a.tackling*f*w.defense.tackling+a.marking*f*w.defense.marking+a.positioning*f*w.defense.positioning };
}
export function teamRatings(t:Team):{attack:number;defense:number} {
 let attack=0,defense=0;
 t.lineup.forEach((id,i)=>{ if(i===0)return;const p=t.roster.find(p=>p.playerId===id);if(!p)return;const r=role(p,FORMATIONS[t.formation][i]);attack+=r.attack;defense+=r.defense; });
 return { attack:attack/10*(1+.01*(t.mastery[t.tactics.attack]-1)),defense:defense/10*(1+.01*(t.mastery[t.tactics.defense]-1)) };
}
export function validateLineup(t:Team):void {
 if(!FORMATIONS[t.formation]||t.lineup.length!==11||t.bench.length!==5)throw new Error('Cần đủ 11 đá chính và 5 dự bị');
 const ids=[...t.lineup,...t.bench];if(new Set(ids).size!==16)throw new Error('Đội hình trùng cầu thủ');
 ids.forEach(id=>{if(!t.roster.some(p=>p.playerId===id))throw new Error('Cầu thủ không thuộc CLB');});
 t.lineup.forEach((id,i)=>{const p=t.roster.find(p=>p.playerId===id)!;const gk=TEMPLATE_BY_ID[p.templateId].positions.includes('GK');if(gk!==(FORMATIONS[t.formation][i]==='GK'))throw new Error('Thủ môn chỉ được xếp vào GK; cần một GK hợp lệ');});
}
export function autoLineup(t:Team,formation:Formation=t.formation):Team {
 const n=clone(t);n.formation=formation;const available=[...n.roster].sort((a,b)=>a.playerId.localeCompare(b.playerId));
 const costs=FORMATIONS[formation].map(pos=>available.map(p=>{if(TEMPLATE_BY_ID[p.templateId].positions.includes('GK')!==(pos==='GK'))return 1000000;return -(pos==='GK'?weighted(effective(p,pos),CONFIG.weights.keeperNormal):role(p,pos).attack+role(p,pos).defense);}));
 const assignment=minimumAssignment(costs);n.lineup=assignment.map(index=>available[index].playerId);
 for(let i=available.length-1;i>=0;i--)if(n.lineup.includes(available[i].playerId))available.splice(i,1);
 n.bench=available.sort((a,b)=>Number(TEMPLATE_BY_ID[b.templateId].group==='GK')-Number(TEMPLATE_BY_ID[a.templateId].group==='GK')||b.stamina-a.stamina||a.playerId.localeCompare(b.playerId)).slice(0,5).map(p=>p.playerId);validateLineup(n);return n;
}
export function assignSlot(t:Team,playerId:string,slot:number):Team {
 const n=clone(t);if(slot<0||slot>=11||!n.roster.some(p=>p.playerId===playerId))throw new Error('Vị trí không hợp lệ');
 const current=n.lineup.indexOf(playerId),old=n.lineup[slot],bench=n.bench.indexOf(playerId);
 n.lineup[slot]=playerId;if(current>=0)n.lineup[current]=old;else if(bench>=0)n.bench[bench]=old;
 validateLineup(n);return n;
}
