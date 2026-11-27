import { writeFileSync } from 'node:fs';
import { createCareer } from '../src/domain/career';
import { execute,canPlayNode } from '../src/application/commands';
import { campaignOpponent } from '../src/content/opponents';
import { CONFIG,COUNTER,VERSIONS } from '../src/content/config';
import { instance,TEMPLATE_BY_ID } from '../src/content/players';
import { autoLineup,teamRatings } from '../src/domain/team';
import { complete } from '../src/engine/match';
import { validateCareer } from '../src/domain/validation';
import type { Attr,Attack,Defense } from '../src/domain/types';
// Public-information policy: rest freely, counter known tactics, buy only role upgrades,
// train one focused attribute per selected player without borrowing or granting resources.
let c=createCareer('CLB Hành trình','progression');const trace=[];let reached:number|undefined;
for(let game=1;game<=500;game++){
 c=execute(c,{type:'REST'});
 if(c.facility<2&&c.money>CONFIG.facilityCosts[c.facility+1]+15000)c=execute(c,{type:'UPGRADE'});
 const healthy=structuredClone(c.team);healthy.roster.forEach(p=>p.stamina=100);const baseline=teamRatings(autoLineup(healthy)),rating=baseline.attack+baseline.defense;
 const candidates=c.market.filter(id=>!c.bought.includes(id)&&!c.team.roster.some(p=>p.templateId===id)&&TEMPLATE_BY_ID[id].buyPrice<c.money-2000).map(id=>{const trial=autoLineup({...healthy,roster:[...healthy.roster,instance(id,'candidate')]});const r=teamRatings(trial);return{id,gain:r.attack+r.defense-rating};}).filter(x=>x.gain>.7).sort((a,b)=>b.gain/TEMPLATE_BY_ID[b.id].buyPrice-a.gain/TEMPLATE_BY_ID[a.id].buyPrice);
 if(candidates.length&&c.team.roster.length<22){c=execute(c,{type:'BUY',templateId:candidates[0].id});c=execute(c,{type:'AUTO',formation:'4-4-2'});
  if(c.team.roster.length>16){const spare=c.team.roster.filter(p=>!c.team.lineup.includes(p.playerId)&&TEMPLATE_BY_ID[p.templateId].group!=='GK').sort((a,b)=>TEMPLATE_BY_ID[a.templateId].buyPrice-TEMPLATE_BY_ID[b.templateId].buyPrice);if(spare[0])c=execute(c,{type:'SELL',playerId:spare[0].playerId});}
 }
 const budget=c.money>25000?3:c.money>10000?1:0;
 for(let turn=0;turn<budget;turn++){
  const targets=c.team.roster.filter(p=>c.team.lineup.includes(p.playerId)&&!c.trained.includes(p.playerId));let trained=false;
  for(const p of targets.sort((a,b)=>(a.attrs.positioning-b.attrs.positioning)||a.playerId.localeCompare(b.playerId))){const t=TEMPLATE_BY_ID[p.templateId];const priorities:Attr[]=t.group==='GK'?['reflexes','handling']:t.group==='DEF'?['tackling','marking']:t.group==='MID'?['passing','positioning']:['finishing','positioning'];const attr=priorities.filter(a=>p.attrs[a]<t.caps[a]).sort((a,b)=>p.attrs[a]-p.attrs[b])[0];if(attr){c=execute(c,{type:'TRAIN',playerId:p.playerId,attr});trained=true;break;}}
  if(!trained)break;
 }
 const node=c.firstWins.length+1,kind=node<=20&&!canPlayNode(c,node)?'campaign':'league';if(c.season.round===14&&kind==='league')c=execute(c,{type:'NEW_SEASON',tier:c.unlockedTier});
 const opponent=kind==='campaign'?campaignOpponent(node):(()=>{const f=c.season.fixtures.find(f=>f.round===c.season.round+1&&(f.home==='player'||f.away==='player'))!;return c.npcTeams.find(t=>t.clubId===(f.home==='player'?f.away:f.home))!;})();
 const attack=(Object.keys(COUNTER) as Attack[]).sort((a,b)=>COUNTER[b][opponent.tactics.defense]-COUNTER[a][opponent.tactics.defense])[0];const defense=(['press','deep','wide'] as Defense[]).sort((a,b)=>COUNTER[opponent.tactics.attack][a]-COUNTER[opponent.tactics.attack][b])[0];
 c=execute(c,{type:'TEAM',team:{...autoLineup(c.team),tactics:{attack,defense,mentality:'balanced'}}});
 c=execute(c,{type:'BEGIN',kind,nodeId:node,seed:0x12340000+game*7919});c.match=complete(c.match!);c=execute(c,{type:'SETTLE',commandId:`progression:${game}`});validateCareer(c);
 trace.push({game,money:c.money,level:c.managerLevel,campaignWins:c.firstWins.length,seasonRound:c.season.round,seasonTier:c.season.tier,unlockedTier:c.unlockedTier,facility:c.facility,kind,score:c.match!.score,rating:teamRatings(c.team)});
 if(c.firstWins.length===20&&c.unlockedTier===2){reached=game;break;}
}
writeFileSync('docs/reports/progression.json',JSON.stringify({versions:VERSIONS,policy:'public counter + free rest + incremental role upgrades + budgeted training',seeds:'0x12340000 + game * 7919',reachedAllCampaignAndUnlockedFinalTierAt:reached??null,final:trace.at(-1),trace},null,2));console.log(JSON.stringify({reached,final:trace.at(-1)}));
