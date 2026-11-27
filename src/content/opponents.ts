import { NPC_NAMES, VERSIONS } from './config';
import { STARTERS, TEMPLATE_BY_ID, instance } from './players';
import { ATTRS, type Attack, type Defense, type Team } from '../domain/types';
import { autoLineup } from '../domain/team';
export const MASTERY = {possession:1,wings:1,direct:1,press:1,deep:1,wide:1};
export const CAMPAIGN = Array.from({length:20},(_,i)=>({nodeId:i+1,region:Math.floor(i/5),name:['Bãi Cỏ','Bờ Sông','Làng Gió','Cầu Tre','Đồng Xanh','Cát Trắng','Sóng Bạc','Hải Âu','Bến Thuyền','Cảng Xanh','Dốc Đá','Rừng Sương','Đồi Mây','Thung Lũng','Đỉnh Nắng','Đèn Phố','Đại Lộ','Quảng Trường','Tháp Sao','Vương Miện'][i],strength:[28,30,33,36,38,38,40,43,46,48,48,51,54,57,60,60,63,66,69,72][i],attack:(['possession','wings','direct'] as Attack[])[i%3],defense:(['deep','press','wide'] as Defense[])[i%3]}));
export function opponent(clubId:string,name:string,target:number,index:number):Team {
 const roster=STARTERS.map((starterId,i)=>{const [group,raw]=starterId.split('-');const offset=target>=52?(group==='gk'?6:group==='fwd'?8:15):target>=40?(group==='gk'?3:group==='fwd'?4:8):0;const id=`${group}-${Number(raw)+offset}`;const p=instance(id,`${clubId}:p${i}`),template=TEMPLATE_BY_ID[id];
  for(const a of ATTRS){const delta=template.baseAttrs[a]-(32+(template.unlockLevel===1?0:template.unlockLevel===3?12:24));p.attrs[a]=Math.max(1,Math.min(template.caps[a],Math.round(target+delta)));}
  return p;});
 return autoLineup({clubId,name,roster,formation:index%3===1?'4-3-3':index%3===2?'5-4-1':'4-4-2',lineup:[],bench:[],tactics:{attack:(['possession','wings','direct'] as Attack[])[index%3],defense:(['deep','press','wide'] as Defense[])[index%3],mentality:'balanced'},mastery:{...MASTERY}});
}
export function campaignOpponent(nodeId:number):Team {const n=CAMPAIGN[nodeId-1];if(!n)throw new Error('Màn không tồn tại');return opponent(`campaign-${nodeId}`,n.name,n.strength,nodeId-1);}
export function leagueOpponents(tier:number):Team[] {return NPC_NAMES.map((name,i)=>opponent(`npc-${i+1}`,name,30+tier*11+i*1.5,i));}
export { VERSIONS };
