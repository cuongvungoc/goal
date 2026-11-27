import { CONFIG } from '../content/config';
import { campaignOpponent } from '../content/opponents';
import { addXP, assertUnlocked, buy, newSeason, quest, recover, refreshMarket, rest, sell, train, updateTeam, upgrade } from '../domain/career';
import { autoLineup, clone, validateLineup } from '../domain/team';
import { standings } from '../domain/season';
import type { Attr, Career, Formation, HalfPlan, MatchSession, Team } from '../domain/types';
import { advance, complete, createMatch, resume } from '../engine/match';
export type Command =
 | {type:'BUY';templateId:string}|{type:'SELL';playerId:string}|{type:'TRAIN';playerId:string;attr:Attr;tutorial?:boolean}
 | {type:'UPGRADE'}|{type:'REST'}|{type:'TEAM';team:Team}|{type:'AUTO';formation:Formation}
 | {type:'BEGIN';kind:'campaign'|'league';seed:number;nodeId?:number}
 | {type:'TICK';all?:boolean}|{type:'RESUME';plan:HalfPlan}|{type:'SETTLE';commandId:string}
 | {type:'NEW_SEASON';tier:number}|{type:'QUEST';questId:'q2'|'q4'|'q5'|'q8'}|{type:'SKIP_TUTORIAL'};
export function canPlayNode(c:Career,nodeId:number):string|undefined {
 if(!Number.isInteger(nodeId)||nodeId<1||nodeId>20)return 'Màn không tồn tại';const reasons=[];
 if(nodeId>1&&!c.firstWins.includes(nodeId-1))reasons.push(`Cần thắng màn ${nodeId-1}`);
 const level=CONFIG.regionLevels[Math.floor((nodeId-1)/5)];if(c.managerLevel<level)reasons.push(`Cần cấp quản lý ${level}`);return reasons.length?reasons.join(' · '):undefined;
}
export function begin(c:Career,kind:'campaign'|'league',seed:number,nodeId?:number):void {
 assertUnlocked(c);validateLineup(c.team);
 let opponent:Team;
 if(kind==='campaign'){const error=canPlayNode(c,nodeId??0);if(error)throw new Error(error);opponent=campaignOpponent(nodeId!);}
 else {if(c.season.round>=14)throw new Error('Mùa giải đã kết thúc. Hãy bắt đầu mùa mới.');const fixture=c.season.fixtures.find(f=>f.round===c.season.round+1&&(f.home==='player'||f.away==='player'))!;opponent=autoLineup(c.npcTeams.find(t=>t.clubId===(fixture.home==='player'?fixture.away:fixture.home))!);}
 if(kind==='league')for(const fixture of c.season.fixtures.filter(f=>f.round===c.season.round+1))fixture.seed=(fixture.home==='player'||fixture.away==='player')?seed>>>0:(seed^((c.season.fixtures.indexOf(fixture)+1)*2654435761))>>>0;
 c.matchSerial++;c.match=createMatch(`${c.careerId}:match-${c.matchSerial}`,kind,[c.team,opponent],seed,nodeId);
}
export function friendly(c:Career,seed:number):MatchSession {assertUnlocked(c);return createMatch('friendly','friendly',[c.team,campaignOpponent(Math.max(1,Math.min(20,c.firstWins.length+1)))],seed);}
function mostUsed(s:MatchSession,keys:string[],first:string):string {
 return keys.sort((a,b)=>(s.tacticTicks[0][b]??0)-(s.tacticTicks[0][a]??0)||(a===first?-1:b===first?1:a.localeCompare(b)))[0];
}
export function settle(c:Career,commandId:string):void {
 const s=c.match;if(!s)throw new Error('Không có trận để quyết toán');
 if(s.state==='SETTLED'||c.settlements.some(x=>x.matchId===s.matchId))return;
 if(s.state!=='COMPLETED'||s.type==='friendly')throw new Error('Trận chính thức chưa kết thúc');
 const outcome=s.score[0]>s.score[1]?0:s.score[0]===s.score[1]?1:2;
 const replay=s.type==='campaign'&&c.firstWins.includes(s.nodeId!),firstWin=s.type==='campaign'&&outcome===0&&!replay;
 let walletDelta=Math.floor(CONFIG.rewards[outcome]*(replay?.5:1))-CONFIG.matchFee,xpDelta=Math.floor(CONFIG.xp[outcome]*(replay?.5:1));const claimedKeys:string[]=[];
 if(firstWin){const key=`campaign:${s.nodeId}:first-win`;if(!c.claimed.includes(key)){walletDelta+=CONFIG.firstWinMoney;xpDelta+=CONFIG.firstWinXP;c.firstWins.push(s.nodeId!);c.claimed.push(key);claimedKeys.push(key);}}
 for(const p of c.team.roster){const final=s.teams[0].roster.find(x=>x.playerId===p.playerId);if(final)p.stamina=final.stamina;}
 c.team.formation=s.teams[0].formation;c.team.tactics=clone(s.teams[0].tactics);
 c.team.lineup=[...s.teams[0].lineup];c.team.bench=[...s.teams[0].bench,...s.removed[0]].slice(0,5);validateLineup(c.team);
 if(s.type==='league'){
  const round=c.season.round+1;
  for(const fixture of c.season.fixtures.filter(f=>f.round===round)){
   if(fixture.score)continue;
   if(fixture.home==='player'||fixture.away==='player'){
    fixture.score=fixture.home==='player'?[...s.score]:[s.score[1],s.score[0]];
    const npc=c.npcTeams.find(t=>t.clubId===s.teams[1].clubId)!;npc.roster=clone(s.teams[1].roster);
   }else{
    const home=c.npcTeams.find(t=>t.clubId===fixture.home)!,away=c.npcTeams.find(t=>t.clubId===fixture.away)!;
    // All simulations finish before the storage transaction opens.
    const npcMatch=complete(createMatch(fixture.id,'league',[autoLineup(home),autoLineup(away)],fixture.seed??((s.seed^((c.season.fixtures.indexOf(fixture)+1)*2654435761))>>>0)));
    fixture.score=[...npcMatch.score];home.roster=clone(npcMatch.teams[0].roster);away.roster=clone(npcMatch.teams[1].roster);
   }
  }
  c.season.round++;
  if(c.season.round===14&&!c.season.rewardClaimed){const rank=standings(c.season).findIndex(row=>row.clubId==='player')+1,key=`season:${c.season.seasonId}:reward`;
   if(!c.claimed.includes(key)){walletDelta+=CONFIG.seasonRewards[Math.min(3,rank-1)];c.claimed.push(key);claimedKeys.push(key);c.seasonHistory.push({seasonId:c.season.seasonId,tier:c.season.tier,rank});if(rank<=3)c.unlockedTier=Math.min(2,Math.max(c.unlockedTier,c.season.tier+1));}
   c.season.rewardClaimed=true;
  }
 }
 for(const [keys,first] of [[['possession','wings','direct'],s.initial[0].tactics.attack],[['press','deep','wide'],s.initial[0].tactics.defense]] as [string[],string][]){
  const key=mostUsed(s,keys,first) as keyof Career['tacticProgress'];c.tacticProgress[key]++;c.team.mastery[key]=Math.min(5,1+Math.floor(c.tacticProgress[key]/5));
 }
 c.money+=walletDelta;addXP(c,xpDelta);c.worldDay++;c.rewardedMatchCount++;c.trainingCycle=c.rewardedMatchCount;c.trainingLeft=3;c.trained=[];recover(c,CONFIG.matchRecovery);
 if(c.rewardedMatchCount%CONFIG.marketEvery===0){c.marketEpoch++;refreshMarket(c);}
 quest(c,'q7');s.state='SETTLED';c.settlements.push({matchId:s.matchId,commandId,walletDelta,xpDelta,claimedKeys});
}
export function execute(input:Career,command:Command):Career {
 const c=clone(input);
 switch(command.type){
 case 'BUY':buy(c,command.templateId);break;case 'SELL':sell(c,command.playerId);break;case 'TRAIN':train(c,command.playerId,command.attr,command.tutorial);break;
 case 'UPGRADE':upgrade(c);break;case 'REST':rest(c);break;case 'TEAM':updateTeam(c,command.team);quest(c,'q4');break;case 'AUTO':assertUnlocked(c);updateTeam(c,autoLineup(c.team,command.formation));break;
 case 'BEGIN':begin(c,command.kind,command.seed,command.nodeId);break;
 case 'TICK':if(!c.match)throw new Error('Không có trận');c.match=advance(c.match,command.all);break;
 case 'RESUME':if(!c.match)throw new Error('Không có trận');c.match=resume(c.match,command.plan);break;
 case 'SETTLE':settle(c,command.commandId);break;case 'NEW_SEASON':newSeason(c,command.tier);break;
 case 'QUEST':quest(c,command.questId);break;case 'SKIP_TUTORIAL':c.tutorialSkipped=true;break;
 }
 return c;
}
