import { CONFIG, COUNTER, FORMATIONS, HEADER_RATE, MENTALITY, PASS_WEIGHT, SHOOT_WEIGHT, VERSIONS, WIDE } from '../content/config';
import { clamp, clone, effective, role, teamRatings, validateLineup, weighted } from '../domain/team';
import type { HalfPlan, MatchEvent, MatchSession, Player, Position, Stats, Team } from '../domain/types';
import { TEMPLATE_BY_ID } from '../content/players';
import { next, normalizeSeed } from './rng';
import { supportsMatchSnapshot } from '../domain/match-version';
const stats = ():Stats => ({chances:0,buildup:0,shots:0,onTarget:0,saves:0,goals:0});
export function createMatch(matchId:string,type:MatchSession['type'],teams:[Team,Team],seed:number,nodeId?:number):MatchSession {
 teams.forEach(validateLineup);
 return { matchId,type,nodeId,seed:seed>>>0,versions:{...VERSIONS},state:'STARTED',tick:0,rngState:normalizeSeed(seed),momentum:[0,0],score:[0,0],initial:clone(teams),teams:clone(teams),events:[],stats:[stats(),stats()],tacticTicks:[{},{}],substitutions:[0,0],removed:[[],[]] };
}
function draw(s:MatchSession):number { const [state,value]=next(s.rngState);s.rngState=state;return value; }
function emit(s:MatchSession,type:MatchEvent['type'],team?:number,actorIds:string[]=[],shotType?:MatchEvent['shotType']):void {
 const sequence=s.events.length;
 s.events.push({eventId:`${s.matchId}:${sequence}`,matchId:s.matchId,tick:s.tick,sequence,type,...(team!==undefined?{teamId:s.teams[team].clubId}:{}),actorIds,...(shotType?{shotType}:{}),...(type==='GOAL'||type==='FULLTIME'?{scoreAfter:[...s.score] as [number,number]}:{})});
}
interface Slot { slotId:string; pos:Position; player:Player }
function slots(t:Team):Slot[] { return t.lineup.map((id,i)=>({slotId:String(i).padStart(2,'0'),pos:FORMATIONS[t.formation][i],player:t.roster.find(p=>p.playerId===id)!})); }
function pick(s:MatchSession,candidates:Slot[],weight:(slot:Slot)=>number):Slot {
 const ordered=[...candidates].sort((a,b)=>a.slotId.localeCompare(b.slotId));
 const total=ordered.reduce((sum,p)=>sum+weight(p),0);if(total<=0)throw new Error('Không có ứng viên pha bóng');
 let target=draw(s)*total;for(const p of ordered){target-=weight(p);if(target<0)return p;}return ordered[ordered.length-1];
}
export function probabilities(creative:number,guard:number,shot:number,coverage:number,keeper:number):{build:number;onTarget:number;goal:number} {
 return {build:clamp(CONFIG.build.base+CONFIG.build.scale*(creative-guard),CONFIG.build.min,CONFIG.build.max),onTarget:clamp(CONFIG.target.base+CONFIG.target.scale*(shot-coverage),CONFIG.target.min,CONFIG.target.max),goal:clamp(CONFIG.goal.base+CONFIG.goal.scale*(shot-keeper),CONFIG.goal.min,CONFIG.goal.max)};
}
function chance(s:MatchSession,i:number):void {
 const j=1-i,team=s.teams[i],opponent=s.teams[j],own=slots(team),op=slots(opponent),w=CONFIG.weights;
 const shooter=pick(s,own,p=>SHOOT_WEIGHT[p.pos]);
 const passer=pick(s,own.filter(p=>p.player.playerId!==shooter.player.playerId),p=>PASS_WEIGHT[p.pos]*(team.tactics.attack==='wings'&&WIDE.includes(p.pos)?1.5:1));
 const groups:Position[][]=['LB','LM','LW'].includes(shooter.pos)?[['RB'],['CB']]:['RB','RM','RW'].includes(shooter.pos)?[['LB'],['CB']]:[['CB'],['CDM'],['CM']];
 const defenders=groups.map(g=>op.filter(p=>g.includes(p.pos))).find(g=>g.length) ?? op.filter(p=>p.pos!=='GK');
 const defender=pick(s,defenders,()=>1),keeper=op.find(p=>p.pos==='GK')!;
 const a=effective(passer.player,passer.pos),d=effective(defender.player,defender.pos),sh=effective(shooter.player,shooter.pos),gk=effective(keeper.player,'GK');
 const actors=[shooter.player.playerId,passer.player.playerId,defender.player.playerId,keeper.player.playerId];
 s.stats[i].chances++;emit(s,'CHANCE_STARTED',i,actors);
 const build=probabilities(weighted(a,w.creative),weighted(d,w.guard),0,0,0).build;
 if(draw(s)>=build){emit(s,'BUILDUP_LOST',i,actors);return;}
 s.stats[i].buildup++;s.stats[i].shots++;
 const shotType=draw(s)<HEADER_RATE[team.tactics.attack]?'header':'normal';
 const shot=weighted(sh,shotType==='header'?w.header:w.normal),coverage=weighted(d,w.coverage),keeperQuality=weighted(gk,shotType==='header'?w.keeperHeader:w.keeperNormal);
 const p=probabilities(0,0,shot,coverage,keeperQuality);
 if(draw(s)>=p.onTarget){emit(s,'SHOT_OFF_TARGET',i,actors,shotType);return;}
 s.stats[i].onTarget++;
 if(draw(s)>=p.goal){s.stats[j].saves++;emit(s,'SAVE',i,actors,shotType);return;}
 s.score[i]++;s.stats[i].goals++;emit(s,'GOAL',i,actors,shotType);
}
function checkVersion(s:MatchSession):void { if(!supportsMatchSnapshot(s))throw new Error('Engine/content không tương thích; chỉ có thể đọc nhật ký trận cũ'); }
/** Mutates only the owned JSON session; no rendering, storage or external entropy. */
export function tick(s:MatchSession):void {
 checkVersion(s);if(s.state!=='STARTED')return;s.tick++;
 s.teams.forEach((t,i)=>{t.roster.forEach(p=>{if(t.lineup.includes(p.playerId))p.stamina=Math.max(0,p.stamina-MENTALITY[t.tactics.mentality].drain/CONFIG.ticks);});
  for(const key of [t.tactics.attack,t.tactics.defense])s.tacticTicks[i][key]=(s.tacticTicks[i][key]??0)+1;
 });
 const ratings=s.teams.map(teamRatings),mindset=s.teams.reduce((sum,t)=>sum+MENTALITY[t.tactics.mentality].rate,0);
 for(let i=0;i<2;i++){const j=1-i,a=ratings[i].attack,d=ratings[j].defense,r=(a-d)/(a+d+1),t=s.teams[i];s.momentum[i]+=CONFIG.momentum.base*clamp(1+CONFIG.momentum.ratio*r+COUNTER[t.tactics.attack][s.teams[j].tactics.defense]+mindset,CONFIG.momentum.min,CONFIG.momentum.max);}
 const due=[0,1].filter(i=>s.momentum[i]>=CONFIG.momentum.threshold);
 due.forEach(i=>{s.momentum[i]-=CONFIG.momentum.threshold;});
 if(due.length===2&&draw(s)<.5)due.reverse();due.forEach(i=>chance(s,i));
 if(s.tick===CONFIG.halftime){s.state='HALFTIME';emit(s,'HALFTIME');}
 if(s.tick===CONFIG.ticks){s.state='COMPLETED';emit(s,'FULLTIME');}
}
export function advance(s:MatchSession,all=false):MatchSession { const n=clone(s);do{tick(n);}while(all&&n.state==='STARTED');return n; }
export function defaultPlan(t:Team):HalfPlan { return {formation:t.formation,lineup:[...t.lineup],tactics:{...t.tactics}}; }
export function applyPlan(s:MatchSession,side:number,plan:HalfPlan):void {
 if(s.state!=='HALFTIME')throw new Error('Chỉ đổi đội lúc nghỉ giữa hiệp');
 const t=s.teams[side],initial=s.initial[side],old=[...t.lineup],incoming=plan.lineup.filter(id=>!old.includes(id)),outgoing=old.filter(id=>!plan.lineup.includes(id));
 if(incoming.length!==outgoing.length||s.substitutions[side]+incoming.length>CONFIG.maxSubs)throw new Error('Tối đa 3 lần thay người');
 incoming.forEach(id=>{if(!initial.bench.includes(id)||s.removed[side].includes(id))throw new Error('Chỉ dùng dự bị đã đăng ký; người ra không quay lại');});
 const updated={...clone(t),formation:plan.formation,lineup:[...plan.lineup],bench:t.bench.filter(id=>!incoming.includes(id)),tactics:{...plan.tactics}};
 // Match validation uses the registered list; outgoing players remain registered, but cannot return.
 validateLineup({...updated,bench:[...updated.bench,...outgoing]});
 s.teams[side]=updated;s.substitutions[side]+=incoming.length;s.removed[side].push(...outgoing);
 incoming.forEach((id,k)=>emit(s,'SUBSTITUTION',side,[outgoing[k],id]));
}
export function aiPlan(s:MatchSession,side:number):HalfPlan {
 const t=s.teams[side],op=1-side,plan=defaultPlan(t),levels=['cautious','balanced','aggressive'] as const;
 let level=levels.indexOf(plan.tactics.mentality);
 if(s.score[side]<s.score[op]&&s.stats[side].chances<=s.stats[op].chances)level=Math.min(2,level+1);
 if(s.score[side]-s.score[op]>=2)level=Math.max(0,level-1);plan.tactics.mentality=levels[level];
 const available=t.bench.map(id=>t.roster.find(p=>p.playerId===id)!);let count=0;
 const ordered=t.lineup.map((id,i)=>({p:t.roster.find(p=>p.playerId===id)!,i})).sort((a,b)=>a.p.stamina-b.p.stamina||a.i-b.i);
 for(const {p,i} of ordered){if(count>=CONFIG.maxSubs)break;const pos=FORMATIONS[t.formation][i];
 const score=(p:Player)=>pos==='GK'?weighted(effective(p,pos),CONFIG.weights.keeperNormal):role(p,pos).attack+role(p,pos).defense;
 const choices=available.filter(b=>TEMPLATE_BY_ID[b.templateId].positions.includes(pos)).sort((a,b)=>score(b)-score(a)||a.playerId.localeCompare(b.playerId));
 if(choices[0]&&score(choices[0])>score(p)){plan.lineup[i]=choices[0].playerId;available.splice(available.indexOf(choices[0]),1);count++;}}
 return plan;
}
export function resume(s:MatchSession,plan?:HalfPlan):MatchSession {
 checkVersion(s);if(s.state!=='HALFTIME')throw new Error('Trận chưa đến giờ nghỉ');
 const n=clone(s),plans:[HalfPlan,HalfPlan]=[plan??aiPlan(n,0),aiPlan(n,1)];
 applyPlan(n,0,plans[0]);applyPlan(n,1,plans[1]);n.halfPlans=clone(plans);n.state='STARTED';return n;
}
export function complete(s:MatchSession):MatchSession { let n=advance(s,true);if(n.state==='HALFTIME')n=advance(resume(n),true);return n; }
