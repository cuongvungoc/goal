import { CONFIG } from '../content/config';
import { leagueOpponents, MASTERY } from '../content/opponents';
import { instance, STARTERS, TEMPLATES, TEMPLATE_BY_ID } from '../content/players';
import { RNG } from '../engine/rng';
import { autoLineup, clone, validateLineup } from './team';
import { schedule } from './season';
import type { Attr, Career, Player } from './types';
export function createCareer(name:string,careerId:string):Career {
 const trimmed=name.trim();if(trimmed.length<2||trimmed.length>32)throw new Error('Tên CLB cần 2–32 ký tự');
 const team=autoLineup({clubId:'player',name:trimmed,roster:STARTERS.map((id,i)=>instance(id,`player:p${i}`)),formation:'4-4-2',lineup:[],bench:[],tactics:{attack:'possession',defense:'deep',mentality:'balanced'},mastery:{...MASTERY}});
 const c:Career={careerId,team,money:CONFIG.initialMoney,managerXP:0,managerLevel:1,worldDay:1,rewardedMatchCount:0,trainingCycle:0,trainingLeft:3,trained:[],facility:0,market:[],marketEpoch:0,bought:[],nextPlayer:16,matchSerial:0,firstWins:[],claimed:[],tutorial:['q1'],tutorialSkipped:false,tacticProgress:{possession:0,wings:0,direct:0,press:0,deep:0,wide:0},npcTeams:leagueOpponents(0),season:{seasonId:'season-1',tier:0,round:0,fixtures:[],rewardClaimed:false},seasonHistory:[],unlockedTier:0,settlements:[]};
 c.season.fixtures=schedule(['player',...c.npcTeams.map(t=>t.clubId)],c.season.seasonId);refreshMarket(c);return c;
}
export function assertUnlocked(c:Career):void {if(c.match&&c.match.type!=='friendly'&&c.match.state!=='SETTLED')throw new Error('Trận chính thức đang diễn ra. Chỉ điều chỉnh đội hình tại giờ nghỉ.');}
export function refreshMarket(c:Career):void {
 const owned=new Set(c.team.roster.map(p=>p.templateId));const candidates=TEMPLATES.filter(p=>p.unlockLevel<=c.managerLevel&&!owned.has(p.templateId));
 const rng=new RNG(0x785a+c.marketEpoch*7919);const selected:string[]=[];
 for(const group of ['GK','DEF','MID','FWD']){const pool=candidates.filter(p=>p.group===group&&!selected.includes(p.templateId));if(pool.length)selected.push(pool[Math.floor(rng.float()*pool.length)].templateId);}
 while(selected.length<6){const pool=candidates.filter(p=>!selected.includes(p.templateId));if(!pool.length)break;selected.push(pool[Math.floor(rng.float()*pool.length)].templateId);}
 c.market=selected;c.bought=[];
}
export function buy(c:Career,templateId:string):void {
 assertUnlocked(c);const p=TEMPLATE_BY_ID[templateId];if(!p||!c.market.includes(templateId)||c.bought.includes(templateId)||c.team.roster.some(x=>x.templateId===templateId))throw new Error('Ứng viên không còn bán');
 if(p.unlockLevel>c.managerLevel)throw new Error('Chưa đủ cấp quản lý');if(c.team.roster.length>=CONFIG.maxRoster)throw new Error('CLB đã đủ 22 người');
 if(c.money<p.buyPrice)throw new Error(`Cần thêm ${(p.buyPrice-c.money).toLocaleString('vi-VN')} tiền để tuyển`);
 c.money-=p.buyPrice;c.team.roster.push(instance(templateId,`player:p${c.nextPlayer++}`));c.bought.push(templateId);
}
export function sell(c:Career,playerId:string):void {
 assertUnlocked(c);const p=c.team.roster.find(p=>p.playerId===playerId);if(!p)throw new Error('Cầu thủ không tồn tại');
 if(c.team.roster.length<=CONFIG.minRoster)throw new Error('Phải giữ ít nhất 16 cầu thủ');
 if(TEMPLATE_BY_ID[p.templateId].group==='GK'&&c.team.roster.filter(p=>TEMPLATE_BY_ID[p.templateId].group==='GK').length<=2)throw new Error('Phải giữ ít nhất 2 thủ môn');
 c.team.roster=c.team.roster.filter(p=>p.playerId!==playerId);c.money+=Math.floor(TEMPLATE_BY_ID[p.templateId].buyPrice*CONFIG.sellRatio);
 if([...c.team.lineup,...c.team.bench].includes(playerId))c.team=autoLineup(c.team);
}
export function trainingPreview(p:Player,attr:Attr,facility:number,extra=0):{attribute:number;tp:number;gain:number} {
 const cap=TEMPLATE_BY_ID[p.templateId].caps[attr];let attribute=p.attrs[attr],tp=p.trainingPoints+CONFIG.tp[facility]+extra;
 while(attribute<cap&&tp>=3+Math.floor(attribute/20)){tp-=3+Math.floor(attribute/20);attribute++;}
 return {attribute,tp,gain:attribute-p.attrs[attr]};
}
export function train(c:Career,playerId:string,attr:Attr,tutorial=false):void {
 assertUnlocked(c);const p=c.team.roster.find(p=>p.playerId===playerId);if(!p)throw new Error('Không tìm thấy cầu thủ');
 if(c.trainingLeft<=0)throw new Error('Đã dùng hết 3 lượt; thi đấu trận có thưởng để cấp lại');
 if(c.trained.includes(playerId))throw new Error('Cầu thủ đã được tập trong chu kỳ này');
 if(p.attrs[attr]>=TEMPLATE_BY_ID[p.templateId].caps[attr])throw new Error('Thuộc tính đã chạm trần; hãy chọn mục tiêu khác');
 if(tutorial&&c.claimed.includes('quest:training'))throw new Error('Đã dùng lượt hướng dẫn miễn phí');
 const fee=tutorial?0:CONFIG.trainingFee;if(c.money<fee)throw new Error('Không đủ 300 tiền. Hãy thi đấu hoặc chọn lượt hướng dẫn nếu còn.');
 const extra=tutorial?Math.max(0,3+Math.floor(p.attrs[attr]/20)-p.trainingPoints-CONFIG.tp[c.facility]):0;
 const preview=trainingPreview(p,attr,c.facility,extra);p.attrs[attr]=preview.attribute;p.trainingPoints=preview.tp;c.money-=fee;c.trainingLeft--;c.trained.push(playerId);
 if(tutorial){c.claimed.push('quest:training');c.claimed.push(`quest:training:tp:${extra}`);quest(c,'q6');}
}
export function upgrade(c:Career):void {assertUnlocked(c);if(c.facility>=2)throw new Error('Sân tập đã tối đa');const fee=CONFIG.facilityCosts[c.facility+1];if(c.money<fee)throw new Error(`Cần thêm ${fee-c.money} tiền nâng sân tập`);c.money-=fee;c.facility++;}
export function recover(c:Career,amount:number):void {[c.team,...c.npcTeams].forEach(t=>t.roster.forEach(p=>{p.stamina=Math.min(100,p.stamina+amount);}));}
export function rest(c:Career):void {assertUnlocked(c);c.worldDay++;recover(c,CONFIG.restRecovery);}
export function addXP(c:Career,amount:number):void {c.managerXP+=amount;while(c.managerLevel<20&&c.managerXP>=100+40*(c.managerLevel-1)){c.managerXP-=100+40*(c.managerLevel-1);c.managerLevel++;}}
export function quest(c:Career,id:string):void {if(!c.tutorial.includes(id))c.tutorial.push(id);}
export function updateTeam(c:Career,team:Career['team']):void {assertUnlocked(c);const updated={...clone(c.team),formation:team.formation,lineup:[...team.lineup],bench:[...team.bench],tactics:{...team.tactics}};validateLineup(updated);c.team=updated;quest(c,'q3');}
export function newSeason(c:Career,tier:number):void {
 assertUnlocked(c);if(c.season.round!==14||!c.season.rewardClaimed)throw new Error('Hãy hoàn thành mùa hiện tại trước');
 if(!Number.isInteger(tier)||tier<0||tier>Math.min(2,c.unlockedTier))throw new Error('Mức giải chưa mở');
 const seasonId=`season-${c.seasonHistory.length+1}`;c.npcTeams=leagueOpponents(tier);c.season={seasonId,tier,round:0,rewardClaimed:false,fixtures:schedule(['player',...c.npcTeams.map(t=>t.clubId)],seasonId)};
}
