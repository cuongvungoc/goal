import { ATTRS, type Career, type MatchSession, type Team } from './types';
import { CONFIG, FORMATIONS, LABELS } from '../content/config';
import { TEMPLATE_BY_ID, TEMPLATES, POSITION_GROUP } from '../content/players';
import { validateLineup } from './team';
import { supportsMatchSnapshot } from './match-version';
function ensure(ok:unknown,message:string):asserts ok {if(!ok)throw new Error(`Dữ liệu không hợp lệ: ${message}`);}
const integer=(n:number,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function unique(values:unknown[]):boolean{return new Set(values).size===values.length;}
export function validateTeam(t:Team,match=false):void {
 ensure(t&&typeof t.clubId==='string'&&typeof t.name==='string'&&t.name.length<=64,'CLB');ensure(Array.isArray(t.roster)&&t.roster.length>=16&&t.roster.length<=22,'roster 16–22');
 ensure(t.roster.filter(p=>TEMPLATE_BY_ID[p.templateId]?.group==='GK').length>=2,'ít nhất 2 GK');ensure(unique(t.roster.map(p=>p.playerId)),'playerId trùng');ensure(unique(t.roster.map(p=>p.templateId)),'template đang sở hữu trùng');
 for(const p of t.roster){const template=TEMPLATE_BY_ID[p.templateId];ensure(template,'templateId');ensure(typeof p.playerId==='string'&&p.playerId.length<200,'playerId');ensure(p.attrs&&Object.keys(p.attrs).length===12,'12 thuộc tính');for(const a of ATTRS)ensure(integer(p.attrs[a],1,template.caps[a]),`thuộc tính ${a} / trần`);ensure(Number.isFinite(p.stamina)&&p.stamina>=0&&p.stamina<=100,'thể lực');ensure(integer(p.trainingPoints,0,1000000),'TP');}
 ensure(FORMATIONS[t.formation],'sơ đồ');ensure(t.tactics&&typeof t.tactics.attack==='string'&&Object.hasOwn(LABELS.attack,t.tactics.attack)&&typeof t.tactics.defense==='string'&&Object.hasOwn(LABELS.defense,t.tactics.defense)&&typeof t.tactics.mentality==='string'&&Object.hasOwn(LABELS.mentality,t.tactics.mentality),'chiến thuật');
 for(const key of ['possession','wings','direct','press','deep','wide'] as const)ensure(integer(t.mastery[key],1,5),'độ thuần thục');
 if(!match)validateLineup(t);
}
export function validateMatch(s:MatchSession):void {
 ensure(s&&typeof s.matchId==='string'&&['campaign','league','friendly'].includes(s.type),'matchId / loại trận');
 ensure(supportsMatchSnapshot(s),'phiên bản trận không tương thích');
 ensure(integer(s.seed,0,4294967295)&&integer(s.rngState,1,4294967295),'RNG');ensure(integer(s.tick,0,90),'tick');
 ensure(['STARTED','HALFTIME','COMPLETED','SETTLED'].includes(s.state),'vòng đời trận');
 ensure(s.state==='STARTED'?s.tick<90&&(s.tick!==45||!!s.halfPlans):s.state==='HALFTIME'?s.tick===45:s.tick===90,'phase / tick');
 ensure(s.teams?.length===2&&s.initial?.length===2,'hai đội');s.initial.forEach(t=>validateTeam(t));s.teams.forEach((t,i)=>{validateTeam(t,true);ensure(s.removed[i]&&unique(s.removed[i])&&s.removed[i].length===s.substitutions[i]&&integer(s.substitutions[i],0,3),'thay người');validateLineup({...t,bench:[...t.bench,...s.removed[i]]});ensure(t.roster.every(p=>s.initial[i].roster.some(q=>q.playerId===p.playerId&&q.templateId===p.templateId)),'cầu thủ trận');});
 ensure(s.score?.length===2&&s.score.every(n=>integer(n,0,90)),'tỷ số');ensure(s.momentum?.length===2&&s.momentum.every(n=>Number.isFinite(n)&&n>=0&&n<100),'nhịp');
 ensure(Array.isArray(s.events)&&s.events.length<5000,'event log');let prevTick=0;
 s.events.forEach((e,i)=>{ensure(e.sequence===i&&e.eventId===`${s.matchId}:${i}`&&e.matchId===s.matchId&&integer(e.tick,0,s.tick)&&e.tick>=prevTick,'sequence / tick');prevTick=e.tick;ensure(['CHANCE_STARTED','BUILDUP_LOST','SHOT_OFF_TARGET','SAVE','GOAL','HALFTIME','SUBSTITUTION','FULLTIME'].includes(e.type),'event type');ensure(Array.isArray(e.actorIds)&&e.actorIds.every(id=>s.teams.some(t=>t.roster.some(p=>p.playerId===id))),'actorIds');});
 const running=[0,0];s.events.forEach(e=>{if(e.type==='GOAL'){const side=s.teams.findIndex(t=>t.clubId===e.teamId);ensure(side>=0,'team GOAL');running[side]++;ensure(e.scoreAfter?.every((x,i)=>x===running[i]),'scoreAfter');}});ensure(s.score.every((x,i)=>x===running[i]),'tỷ số phải cộng từ GOAL');
 s.stats.forEach((st,i)=>{for(const n of Object.values(st))ensure(integer(n,0,90),'thống kê');ensure(st.goals===s.score[i]&&st.shots===st.buildup&&st.shots<=st.chances&&st.onTarget<=st.shots&&st.onTarget===st.goals+s.stats[1-i].saves,'toàn vẹn thống kê');});
}
export function validateCareer(c:Career):void {
 ensure(c&&typeof c.careerId==='string','careerId');validateTeam(c.team);ensure(c.team.clubId==='player','CLB người chơi');
 for(const k of ['money','managerXP','worldDay','rewardedMatchCount','trainingCycle','nextPlayer','matchSerial','marketEpoch'] as const)ensure(integer(c[k],0,1000000000),k);
 ensure(integer(c.managerLevel,1,20)&&integer(c.facility,0,2)&&integer(c.trainingLeft,0,3),'cấp / lượt tập');ensure(c.trainingCycle===c.rewardedMatchCount,'chu kỳ tập');
 ensure(Array.isArray(c.trained)&&unique(c.trained)&&c.trained.length<=3&&c.trained.every(id=>typeof id==='string'),'đã tập');
 ensure(Array.isArray(c.market)&&unique(c.market)&&c.market.length<=6&&c.market.every(id=>TEMPLATE_BY_ID[id]),'thị trường');ensure(Array.isArray(c.bought)&&c.bought.every(id=>c.market.includes(id)),'ứng viên đã mua');
 ensure(Array.isArray(c.firstWins)&&unique(c.firstWins)&&c.firstWins.every(n=>integer(n,1,20)),'chiến dịch');ensure(Array.isArray(c.claimed)&&unique(c.claimed)&&c.claimed.every(k=>typeof k==='string'),'claimed keys');
 ensure(Array.isArray(c.tutorial)&&unique(c.tutorial)&&c.tutorial.every(k=>/^q[1-8]$/.test(k))&&typeof c.tutorialSkipped==='boolean','hướng dẫn');
 ensure(c.tacticProgress&&Object.keys(c.tacticProgress).length===6,'tiến độ chiến thuật');for(const key of ['possession','wings','direct','press','deep','wide'] as const)ensure(integer(c.tacticProgress[key]),'tiến độ chiến thuật');ensure(c.npcTeams?.length===7&&unique(c.npcTeams.map(t=>t.clubId)),'7 NPC');c.npcTeams.forEach(t=>validateTeam(t));
 const season=c.season;ensure(season&&integer(season.round,0,14)&&integer(season.tier,0,2)&&typeof season.rewardClaimed==='boolean'&&typeof season.seasonId==='string','mùa giải');
 ensure(season.fixtures?.length===56&&unique(season.fixtures.map(f=>f.id)),'56 trận');const clubs=['player',...c.npcTeams.map(t=>t.clubId)];const pairs=new Map<string,number>();
 for(let round=1;round<=14;round++){const fixtures=season.fixtures.filter(f=>f.round===round);ensure(fixtures.length===4&&unique(fixtures.flatMap(f=>[f.home,f.away])),'mỗi đội một trận mỗi vòng');}
 for(const f of season.fixtures){ensure(clubs.includes(f.home)&&clubs.includes(f.away)&&f.home!==f.away&&integer(f.round,1,14),'fixture');const key=`${f.home}:${f.away}`;pairs.set(key,(pairs.get(key)??0)+1);ensure((f.round<=season.round)===!!f.score,'kết quả / vòng');if(f.seed!==undefined)ensure(integer(f.seed,0,4294967295),'seed NPC');if(f.score)ensure(f.score.length===2&&f.score.every(n=>integer(n,0,90)),'tỷ số NPC');}ensure(pairs.size===56&&[...pairs.values()].every(n=>n===1),'hai lượt sân nhà sân khách');
 ensure(Array.isArray(c.seasonHistory)&&unique(c.seasonHistory.map(s=>s.seasonId))&&c.seasonHistory.every(s=>typeof s.seasonId==='string'&&integer(s.tier,0,2)&&integer(s.rank,1,8))&&integer(c.unlockedTier,0,2),'lịch sử giải');ensure(Array.isArray(c.settlements)&&unique(c.settlements.map(s=>s.matchId)),'quyết toán');for(const s of c.settlements)ensure(typeof s.matchId==='string'&&typeof s.commandId==='string'&&Number.isSafeInteger(s.walletDelta)&&integer(s.xpDelta)&&Array.isArray(s.claimedKeys),'settlement');
 if(c.match){validateMatch(c.match);ensure(c.match.type!=='friendly','không lưu giao hữu vào career');ensure((c.match.state==='SETTLED')===c.settlements.some(s=>s.matchId===c.match!.matchId),'trạng thái settlement');}
}
export function validateContent():void {
 for(const p of Object.values(TEMPLATE_BY_ID)){ensure(integer(p.buyPrice,1)&&integer(p.unlockLevel,1,20),'giá / mở khóa');ensure(p.positions.length>0&&unique(p.positions),'vị trí');for(const a of ATTRS)ensure(integer(p.baseAttrs[a],1,p.caps[a])&&integer(p.caps[a],1,100),'base / cap');}
 ensure(TEMPLATES.length===500&&unique(TEMPLATES.map(p=>p.templateId))&&unique(TEMPLATES.map(p=>p.name.normalize('NFKC').toLocaleLowerCase('vi'))),'500 danh tính khác nhau');
 for(const p of TEMPLATES){ensure(p.positions.every(pos=>Object.hasOwn(POSITION_GROUP,pos))&&p.group===POSITION_GROUP[p.positions[0]],'nhóm theo vị trí tự nhiên');ensure(p.group==='GK'?p.positions.length===1&&!p.positions.some(pos=>pos!=='GK'):!p.positions.includes('GK'),'vị trí GK');ensure(p.provenance?.sourceUrl.startsWith('https://www.uefa.com/')&&p.provenance.country.length===3,'nguồn danh tính');}
 for(const w of Object.values(CONFIG.weights))ensure(Math.abs(Object.values(w).reduce((s,n)=>s+n,0)-1)<1e-9,'tổng trọng số');
 for(const slots of Object.values(FORMATIONS))ensure(slots.length===11&&slots.filter(p=>p==='GK').length===1,'sơ đồ');
}
