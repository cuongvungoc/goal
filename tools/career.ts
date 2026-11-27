import { mkdirSync,writeFileSync } from 'node:fs';
import { createCareer } from '../src/domain/career';
import { execute,canPlayNode } from '../src/application/commands';
import { complete } from '../src/engine/match';
import { autoLineup,teamRatings } from '../src/domain/team';
import { instance, TEMPLATE_BY_ID } from '../src/content/players';
import { ATTRS,type Attr,type Career } from '../src/domain/types';
import { validateCareer } from '../src/domain/validation';
import { VERSIONS } from '../src/content/config';
const policies=['save-only','training','recruiting','balanced','planned'];const results=[];
for(const policy of policies){let c=createCareer('CLB Kiểm chứng',`policy:${policy}`);const trace=[];let attempts=0,failures=0;
 for(let game=1;game<=100;game++){
  if(policy==='training'||policy==='balanced'||policy==='planned'){
   if(c.facility<2&&c.money>(c.facility===0?12000:26000))c=execute(c,{type:'UPGRADE'});
   for(let turn=0;turn<3;turn++){
    const candidates=c.team.roster.filter(p=>c.team.lineup.includes(p.playerId)&&!c.trained.includes(p.playerId)).sort((a,b)=>a.trainingPoints-b.trainingPoints||a.playerId.localeCompare(b.playerId));
    if(!candidates.length||c.money<300)break;const p=candidates[(game+turn)%candidates.length],t=TEMPLATE_BY_ID[p.templateId];
    const priorities:Attr[]=t.group==='GK'?['reflexes','handling','aerial']:t.group==='DEF'?['tackling','marking','passing','positioning']:t.group==='MID'?['passing','positioning','dribbling','tackling']:['finishing','positioning','heading','pace'];
    const attr=priorities.filter(a=>p.attrs[a]<t.caps[a]).sort((a,b)=>p.attrs[a]-p.attrs[b])[0];if(!attr)continue;c=execute(c,{type:'TRAIN',playerId:p.playerId,attr});
   }
  }
  if(policy==='recruiting'||policy==='balanced'||policy==='planned'){
   const current=teamRatings(c.team),score=current.attack+current.defense;
   const choices=c.market.filter(id=>!c.bought.includes(id)&&!c.team.roster.some(p=>p.templateId===id)&&TEMPLATE_BY_ID[id].buyPrice<c.money-5000).map(id=>{
    const next=autoLineup({...structuredClone(c.team),roster:[...c.team.roster,instance(id,'candidate')]});const ratings=teamRatings(next);
    return {id,gain:ratings.attack+ratings.defense-score};
   }).filter(x=>policy!=='planned'||x.gain>=1.0).sort((a,b)=>policy==='planned'?b.gain/TEMPLATE_BY_ID[b.id].buyPrice-a.gain/TEMPLATE_BY_ID[a.id].buyPrice:TEMPLATE_BY_ID[b.id].buyPrice-TEMPLATE_BY_ID[a.id].buyPrice);
   let purchased=false;
   if(choices.length&&c.team.roster.length<22){c=execute(c,{type:'BUY',templateId:choices[0].id});c=execute(c,{type:'AUTO',formation:'4-4-2'});purchased=true;}
   if(purchased&&c.team.roster.length>16){const extras=c.team.roster.filter(p=>!c.team.lineup.includes(p.playerId)&&TEMPLATE_BY_ID[p.templateId].group!=='GK').sort((a,b)=>ATTRS.reduce((s,k)=>s+a.attrs[k]-b.attrs[k],0));if(extras.length){try{c=execute(c,{type:'SELL',playerId:extras[0].playerId});}catch{}}}
  }
  c=execute(c,{type:'AUTO',formation:c.team.formation});if(c.team.roster.filter(p=>c.team.lineup.includes(p.playerId)).some(p=>p.stamina<65))c=execute(c,{type:'REST'});
  let nextNode=c.firstWins.length+1;let kind:'campaign'|'league'=nextNode<=20&&!canPlayNode(c,nextNode)?'campaign':'league';if(c.season.round===14&&kind==='league')c=execute(c,{type:'NEW_SEASON',tier:Math.min(c.unlockedTier,2)});
  c=execute(c,{type:'BEGIN',kind,nodeId:nextNode,seed:100000+game*7919});c.match=complete(c.match!);c=execute(c,{type:'SETTLE',commandId:`policy:${policy}:${game}`});attempts++;if(c.match!.score[0]<c.match!.score[1])failures++;
  validateCareer(c);trace.push({game,money:c.money,level:c.managerLevel,worldDay:c.worldDay,campaignWins:c.firstWins.length,kind,node:kind==='campaign'?nextNode:undefined,score:c.match!.score,trainingLeft:c.trainingLeft,facility:c.facility,roster:c.team.roster.length,rating:teamRatings(c.team),seasonRound:c.season.round,unlockedTier:c.unlockedTier});
 }
 results.push({policy,seeds:'100000 + game * 7919',at30:trace[29],at100:trace[99],attempts,losses:failures,blocked:false,trace});console.log(policy,JSON.stringify({at30:trace[29],at100:trace[99]}));
}
mkdirSync('docs/reports',{recursive:true});writeFileSync('docs/reports/career.json',JSON.stringify({versions:VERSIONS,results,note:'Five deterministic policies, one seed series each: regression for deadlocks and resource invariants, not evidence of player enjoyment or full reachability.'},null,2));
