import catalog from './player-catalog.json';
import { LEGACY_TEMPLATES } from './legacy-players';
import { ATTRS, type Attr, type Attributes, type Group, type Player, type PlayerTemplate, type Position } from '../domain/types';

export const PLAYER_DATA_VERSION = '2.0.0';
export const RATING_VERSION = '1.0.0';
export const CATALOG_DATE = '2026-11-27';
export const POSITION_GROUP: Record<Position,Group> = {GK:'GK',LB:'DEF',CB:'DEF',RB:'DEF',CDM:'MID',CM:'MID',LM:'MID',RM:'MID',LW:'FWD',RW:'FWD',ST:'FWD'};
const keyAttrs: Record<Position,Attr[]> = {
 GK:['reflexes','handling','aerial','positioning'],CB:['tackling','marking','positioning','strength','heading','passing'],
 LB:['tackling','marking','positioning','pace','passing'],RB:['tackling','marking','positioning','pace','passing'],
 CDM:['tackling','marking','positioning','strength','passing'],CM:['passing','dribbling','positioning','tackling','marking'],
 LM:['passing','dribbling','positioning','pace'],RM:['passing','dribbling','positioning','pace'],
 LW:['finishing','dribbling','positioning','pace','passing'],RW:['finishing','dribbling','positioning','pace','passing'],
 ST:['finishing','dribbling','positioning','pace','heading','strength'],
};
// Static gameplay profiles, not statistics or ratings supplied by UEFA/EA.
const profiles: Record<string,{label:string;offsets:Partial<Record<Attr,number>>}> = {
 reflex:{label:'Phản xạ nhanh',offsets:{reflexes:7,aerial:-3}},secure:{label:'Bắt bóng chắc',offsets:{handling:7,reflexes:-2}},command:{label:'Làm chủ không chiến',offsets:{aerial:8,positioning:3,handling:-3}},
 stopper:{label:'Tranh chấp mạnh',offsets:{tackling:6,strength:7,pace:-5,passing:-5}},reader:{label:'Đọc tình huống',offsets:{marking:6,positioning:6,pace:-3}},builder:{label:'Chuyền từ tuyến dưới',offsets:{passing:8,positioning:3,strength:-4}},
 runner:{label:'Tốc độ và di chuyển',offsets:{pace:8,positioning:4,heading:-5}},anchor:{label:'Thu hồi bóng',offsets:{tackling:8,marking:7,strength:5,dribbling:-5}},
 creator:{label:'Kiến tạo',offsets:{passing:8,positioning:5,tackling:-5,marking:-5}},carrier:{label:'Dẫn bóng xuyên tuyến',offsets:{dribbling:8,pace:5,marking:-4}},
 dribbler:{label:'Đột phá kỹ thuật',offsets:{dribbling:9,pace:4,heading:-6}},poacher:{label:'Chọn chỗ dứt điểm',offsets:{finishing:8,positioning:6,heading:-5,passing:-4}},target:{label:'Không chiến và làm tường',offsets:{heading:10,strength:8,pace:-7,finishing:-3}},
};
function hash(text:string):number {let n=2166136261;for(const char of text)n=Math.imul(n^char.charCodeAt(0),16777619);return n>>>0;}
export const TEMPLATES: PlayerTemplate[] = catalog.map(row=>{
 const positions=row.positions as Position[],natural=positions[0],group=POSITION_GROUP[natural],profile=profiles[row.archetype];
 const baseAttrs=Object.fromEntries(ATTRS.map(a=>{
  const important=keyAttrs[natural].includes(a),goalkeeping=['reflexes','handling','aerial'].includes(a);
  const penalty=important?0:group==='GK'||goalkeeping?24:14;
  const value=row.power-penalty+(hash(`${row.templateId}:${a}`)%9)-4+(profile.offsets[a]??0);
  return [a,Math.max(12,Math.min(row.power<40&&important?42:92,value))];
 })) as Attributes;
 const caps=Object.fromEntries(ATTRS.map(a=>[a,Math.min(98,Math.max(56,baseAttrs[a]+row.growth+hash(`${row.templateId}:cap:${a}`)%6))])) as Attributes;
 const tier=row.power<44?0:row.power<56?1:row.power<73?2:3;
 return {templateId:row.templateId,name:row.name,group,positions,baseAttrs,caps,unlockLevel:[1,3,5,8][tier],
  buyPrice:[8000,30000,54000,82000][tier]+(row.power-[33,46,55,75][tier])*400+hash(row.templateId)%6*500,
  style:profile.label,provenance:{country:row.country,sourceClub:row.sourceClub,sourceGroup:row.sourceGroup as Group,sourceUrl:row.sourceUrl,observedAt:CATALOG_DATE},
 };
});
// Existing IDs are immutable: old saves keep their trained attrs, caps, prices and positions.
// Only TEMPLATES (500 real identities) is eligible for new market refreshes.
export const TEMPLATE_BY_ID: Record<string,PlayerTemplate> = Object.fromEntries([...LEGACY_TEMPLATES,...TEMPLATES].map(p=>[p.templateId,p]));
export const STARTERS = [3,353,235,236,61,32,232,42,44,367,343,19,75,274,374,150].map(n=>`real-${String(n).padStart(4,'0')}`);
export function instance(templateId:string,playerId:string):Player {
 const p=TEMPLATE_BY_ID[templateId];if(!p)throw new Error('Mẫu cầu thủ không tồn tại');
 return {playerId,templateId,attrs:{...p.baseAttrs},stamina:100,trainingPoints:0};
}
