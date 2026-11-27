import { expect,it,describe } from 'vitest';
import { createCareer, refreshMarket, trainingPreview } from '../src/domain/career';
import { execute, friendly } from '../src/application/commands';
import { complete } from '../src/engine/match';
import { standings } from '../src/domain/season';
import { TEMPLATE_BY_ID } from '../src/content/players';
import { validateCareer } from '../src/domain/validation';
import type { Career } from '../src/domain/types';
function play(c:Career,kind:'campaign'|'league'='campaign',seed=1):Career{let n=execute(c,{type:'BEGIN',kind,seed,nodeId:1});n.match=complete(n.match!);return execute(n,{type:'SETTLE',commandId:`test:${n.match.matchId}`});}
describe('Kinh tế và career',()=>{
 it('thị trường đủ nhóm, không trùng và không sở hữu',()=>{const c=createCareer('CLB thử','a');expect(c.team.roster).toHaveLength(16);expect(c.market).toHaveLength(6);expect(new Set(c.market.map(id=>TEMPLATE_BY_ID[id].group)).size).toBe(4);expect(c.market.some(id=>c.team.roster.some(p=>p.templateId===id))).toBe(false);});
 it('mua bán không sinh lợi nhuận, giữ >=16 và >=2 GK',()=>{let c=createCareer('CLB thử','a');expect(()=>execute(c,{type:'SELL',playerId:c.team.roster[0].playerId})).toThrow();const id=c.market[0],start=c.money;c=execute(c,{type:'BUY',templateId:id});expect(()=>execute(c,{type:'BUY',templateId:id})).toThrow();const p=c.team.roster.at(-1)!;c=execute(c,{type:'SELL',playerId:p.playerId});expect(c.money).toBe(start-TEMPLATE_BY_ID[id].buyPrice+Math.floor(TEMPLATE_BY_ID[id].buyPrice*.6));expect(c.money).toBeLessThan(start);});
 it('TP ở 39→40→41 đúng chi phí 4 rồi 5, giữ dư và trần',()=>{const c=createCareer('CLB thử','a'),p=c.team.roster.find(p=>TEMPLATE_BY_ID[p.templateId].group==='FWD')!;p.attrs.finishing=39;p.trainingPoints=6;expect(trainingPreview(p,'finishing',0)).toEqual({attribute:41,tp:0,gain:2});p.attrs.finishing=TEMPLATE_BY_ID[p.templateId].caps.finishing;expect(()=>execute(c,{type:'TRAIN',playerId:p.playerId,attr:'finishing'})).toThrow('trần');});
 it('mỗi cầu thủ một lượt, tutorial không lặp, hết tiền vẫn thi đấu',()=>{let c=createCareer('CLB thử','a');c.money=0;const id=c.team.roster[0].playerId;expect(()=>execute(c,{type:'TRAIN',playerId:id,attr:'reflexes'})).toThrow();c=execute(c,{type:'TRAIN',playerId:id,attr:'reflexes',tutorial:true});expect(c.money).toBe(0);expect(c.claimed).toContain('quest:training');expect(()=>execute(c,{type:'TRAIN',playerId:id,attr:'reflexes',tutorial:true})).toThrow();c=play(c);expect(c.money).toBeGreaterThan(0);expect(c.trainingLeft).toBe(3);});
 it('nghỉ/giao hữu không tạo tài nguyên hay đổi career',()=>{const c=createCareer('CLB thử','a');const before=structuredClone(c);complete(friendly(c,7));expect(c).toEqual(before);const r=execute(c,{type:'REST'});expect(r.worldDay).toBe(c.worldDay+1);for(const key of ['money','managerXP','trainingLeft','rewardedMatchCount','trainingCycle','market','tacticProgress'] as const)expect(r[key]).toEqual(c[key]);});
 it('làm mới chỉ sau 3 trận có thưởng, thưởng chỉ một lần',()=>{let c=createCareer('CLB thử','a');const market=c.market;c=play(c);expect(c.market).toEqual(market);const before=structuredClone(c);for(let i=0;i<10;i++)c=execute(c,{type:'SETTLE',commandId:'repeat'});expect(c).toEqual(before);c=play(play(c));expect(c.marketEpoch).toBe(1);validateCareer(c);});
 it('khóa thay đổi trong trận, chỉ resume tại giờ nghỉ',()=>{const c=execute(createCareer('CLB thử','a'),{type:'BEGIN',kind:'campaign',seed:4,nodeId:1});for(const cmd of [{type:'REST'},{type:'BUY',templateId:c.market[0]},{type:'UPGRADE'}] as const)expect(()=>execute(c,cmd)).toThrow('Trận chính thức');});
 it('thiếu ứng viên không tạo mẫu giả',()=>{const c=createCareer('CLB thử','a');c.managerLevel=1;c.team.roster.push(...c.market.slice(0,6).map((id,i)=>({playerId:`extra${i}`,templateId:id,attrs:{...TEMPLATE_BY_ID[id].baseAttrs},stamina:100,trainingPoints:0})));refreshMarket(c);expect(c.market.every(id=>!c.team.roster.some(p=>p.templateId===id))).toBe(true);expect(new Set(c.market).size).toBe(c.market.length);});
});
describe('Giải quốc nội',()=>{
 it('14 vòng, 56 trận, mỗi cặp hai lần và mỗi đội một trận mỗi vòng',()=>{const c=createCareer('CLB thử','a'),f=c.season.fixtures;expect(f).toHaveLength(56);for(let r=1;r<=14;r++){const round=f.filter(f=>f.round===r);expect(round).toHaveLength(4);expect(new Set(round.flatMap(f=>[f.home,f.away])).size).toBe(8);}const pairs=new Map<string,number>();f.forEach(f=>{const key=[f.home,f.away].sort().join(':');pairs.set(key,(pairs.get(key)??0)+1);});expect(pairs.size).toBe(28);expect([...pairs.values()].every(n=>n===2)).toBe(true);});
 it('hoàn thành mùa, NPC, thưởng mùa một lần và mùa mới',()=>{let c=createCareer('CLB thử','a');for(let i=0;i<14;i++){c=play(c,'league',i+17);validateCareer(c);}expect(c.season.fixtures.filter(f=>f.score)).toHaveLength(56);expect(standings(c.season).every(r=>r.played===14)).toBe(true);expect(c.season.rewardClaimed).toBe(true);expect(c.seasonHistory).toHaveLength(1);const money=c.money;c=execute(c,{type:'SETTLE',commandId:'again'});expect(c.money).toBe(money);c=execute(c,{type:'NEW_SEASON',tier:0});expect(c.season.round).toBe(0);expect(c.money).toBe(money);validateCareer(c);});
});

it('thưởng thắng đầu không lặp khi đấu lại cùng màn',()=>{
 let c=createCareer('CLB thử','first');let won=false;
 for(let seed=1;seed<40;seed++){let n=execute(c,{type:'BEGIN',kind:'campaign',nodeId:1,seed});n.match=complete(n.match!);c=execute(n,{type:'SETTLE',commandId:`win:${seed}`});if(c.firstWins.includes(1)){won=true;break;}}
 expect(won).toBe(true);const claimed=c.claimed.filter(k=>k==='campaign:1:first-win');expect(claimed).toHaveLength(1);
 let next=execute(c,{type:'BEGIN',kind:'campaign',nodeId:1,seed:5});next.match=complete(next.match!);next=execute(next,{type:'SETTLE',commandId:'replay'});const record=next.settlements.at(-1)!;
 expect(record.walletDelta).toBeLessThanOrEqual(400);expect(record.xpDelta).toBeLessThanOrEqual(40);expect(next.claimed.filter(k=>k==='campaign:1:first-win')).toHaveLength(1);validateCareer(next);
});

it('giới hạn 22 và bảo toàn 2 GK khi đã có thể bán',()=>{
 let c=createCareer('CLB thử','limits');c.money=1000000;const nonGK=c.market.find(id=>TEMPLATE_BY_ID[id].group!=='GK')!;c=execute(c,{type:'BUY',templateId:nonGK});expect(()=>execute(c,{type:'SELL',playerId:c.team.roster[0].playerId})).toThrow('2 thủ môn');
 for(const id of c.market.filter(id=>!c.bought.includes(id)))c=execute(c,{type:'BUY',templateId:id});expect(c.team.roster).toHaveLength(22);refreshMarket(c);expect(()=>execute(c,{type:'BUY',templateId:c.market[0]})).toThrow('22 người');
});

it('seed của bốn trận trong vòng được lưu trước mô phỏng và ổn định qua JSON',()=>{
 const c=execute(createCareer('CLB thử','seeds'),{type:'BEGIN',kind:'league',seed:1234});const fixtures=c.season.fixtures.filter(f=>f.round===1);expect(fixtures).toHaveLength(4);expect(fixtures.every(f=>Number.isInteger(f.seed))).toBe(true);expect(c.match!.tick).toBe(0);expect(JSON.parse(JSON.stringify(c)).season.fixtures.slice(0,4)).toEqual(fixtures);
});
