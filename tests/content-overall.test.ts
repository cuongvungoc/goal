import { readFileSync } from 'node:fs';
import { describe,expect,it } from 'vitest';
import { TEMPLATES,TEMPLATE_BY_ID,STARTERS,instance,POSITION_GROUP } from '../src/content/players';
import { LEGACY_TEMPLATES } from '../src/content/legacy-players';
import { OVERALL_WEIGHTS } from '../src/content/overall-config';
import { overall,effectiveOverall,rawOverall } from '../src/domain/overall';
import { createCareer,refreshMarket } from '../src/domain/career';
import { execute } from '../src/application/commands';
import { ATTRS,type Position } from '../src/domain/types';
import { validateContent,validateCareer } from '../src/domain/validation';
import { positionFactor } from '../src/domain/team';
import { FORMATIONS } from '../src/content/config';
import { createMatch,complete } from '../src/engine/match';
import { campaignOpponent } from '../src/content/opponents';

describe('Danh mục được duyệt',()=>{
 it('đúng 500 tên và thứ tự ID từ CSV, có nguồn, đa dạng thuộc tính và khoảng tăng trưởng',()=>{
  const rows=readFileSync('docs/content/players-approved.csv','utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/).slice(1);
  expect(rows).toHaveLength(500);expect(TEMPLATES.map(t=>t.name)).toEqual(rows.map(row=>JSON.parse(`[${row}]`)[1]));
  expect(new Set(TEMPLATES.map(t=>t.templateId)).size).toBe(500);
  expect(new Set(TEMPLATES.map(t=>JSON.stringify(t.baseAttrs))).size).toBe(500);
  expect(new Set(TEMPLATES.map(t=>t.provenance!.sourceClub)).size).toBe(20);
  expect(new Set(TEMPLATES.map(t=>t.unlockLevel))).toEqual(new Set([1,3,5,8]));
  for(const t of TEMPLATES){expect(t.group).toBe(POSITION_GROUP[t.positions[0]]);expect(ATTRS.every(a=>t.caps[a]>t.baseAttrs[a])).toBe(true);}
  validateContent();
 });
 it('chuẩn hóa các nhãn UEFA rộng, không chia vị trí theo chỉ số dòng',()=>{
  const natural=(name:string)=>TEMPLATES.find(t=>t.name===name)!.positions[0];
  expect(natural('Alphonso Davies')).toBe('LB');expect(natural('Ayden Heaven')).toBe('CB');
  expect(natural('Maxime Estève')).toBe('CB');expect(natural('Sergi Altimira')).toBe('CDM');
  expect(natural('Fermín López')).toBe('CM');expect(natural('Gabriel Veiga')).toBe('CM');
 });
 it('CLB mới dùng 16 danh tính thật; đủ người cho cả 3 sơ đồ; thị trường chỉ dùng 500 người mới',()=>{
  let c=createCareer('CLB mới','catalog');expect(STARTERS).toHaveLength(16);
  expect(c.team.roster.every(p=>p.templateId.startsWith('real-'))).toBe(true);
  expect(['GK','DEF','MID','FWD'].map(g=>c.team.roster.filter(p=>TEMPLATE_BY_ID[p.templateId].group===g).length)).toEqual([2,5,5,4]);
  for(const formation of ['4-4-2','4-3-3','5-4-1'] as const){c=execute(c,{type:'AUTO',formation});validateCareer(c);expect(c.team.lineup.every((id,i)=>positionFactor(c.team.roster.find(p=>p.playerId===id)!,FORMATIONS[formation][i])>=.9)).toBe(true);}
  for(let epoch=0;epoch<50;epoch++){c.marketEpoch=epoch;c.managerLevel=1+epoch%20;refreshMarket(c);expect(c.market).toHaveLength(6);expect(c.market.every(id=>TEMPLATES.some(t=>t.templateId===id)&&!STARTERS.includes(id))).toBe(true);}
 });
 it('instances và tập không thay template hoặc cầu thủ cùng danh tính ở NPC',()=>{
  const t=TEMPLATES[0],a=instance(t.templateId,'a'),b=instance(t.templateId,'b'),original=t.baseAttrs.reflexes;
  a.attrs.reflexes++;expect(t.baseAttrs.reflexes).toBe(original);expect(b.attrs.reflexes).toBe(original);
 });
});

describe('OVR là giá trị hiển thị suy ra từ thuộc tính',()=>{
 it('mọi vị trí có tổng trọng số 1 và cho 50 khi cả 12 thuộc tính đều 50',()=>{
  const p=instance(STARTERS[0],'p');for(const a of ATTRS)p.attrs[a]=50;
  for(const [pos,weights] of Object.entries(OVERALL_WEIGHTS)){
   expect(Object.values(weights).reduce((sum,w)=>sum+w,0)).toBeCloseTo(1);
   expect(rawOverall(p,pos as Position)).toBeCloseTo(50);
   for(const value of [1,100]){for(const a of ATTRS)p.attrs[a]=value;expect(rawOverall(p,pos as Position)).toBeCloseTo(value);}
   for(const a of ATTRS)p.attrs[a]=50;
  }
 });
 it('GK, cánh và ST khớp phép tính tay; không làm tròn các bước trung gian',()=>{
  const p=instance('real-0001','p');for(const a of ATTRS)p.attrs[a]=50;
  Object.assign(p.attrs,{reflexes:80,handling:60,aerial:40});expect(rawOverall(p,'GK')).toBeCloseTo(67.9);expect(overall(p)).toBe(68);
  Object.assign(p.attrs,{finishing:80,dribbling:70,positioning:60,pace:90,passing:55});
  expect(rawOverall(p,'LW')).toBeCloseTo(72.2);expect(rawOverall(p,'ST')).toBeCloseTo(70.6);
 });
 it('OVR gốc không đổi vì thể lực; hiệu dụng nhân hệ số vị trí và thể lực đúng một lần',()=>{
  const p=instance('real-0235','p'),base=overall(p);p.stamina=35;
  expect(overall(p)).toBe(base);
  expect(effectiveOverall(p,'LB')).toBe(Math.round(rawOverall(p,'LB')*.805));
  expect(effectiveOverall(p,'LM')).toBe(Math.round(rawOverall(p,'LM')*.9*.805));
  expect(effectiveOverall(p,'ST')).toBe(Math.round(rawOverall(p,'ST')*.75*.805));
 });
 it('tập cập nhật OVR từ attrs hiện tại, không lưu field OVR dễ lỗi thời',()=>{
  const c=createCareer('CLB tập','ovr'),p=c.team.roster[0];p.trainingPoints=25;const before=overall(p);
  const next=execute(c,{type:'TRAIN',playerId:p.playerId,attr:'reflexes'}).team.roster[0];
  expect(overall(next)).toBeGreaterThan(before);expect(next).not.toHaveProperty('overall');expect(p.attrs.reflexes).toBe(TEMPLATE_BY_ID[p.templateId].baseAttrs.reflexes);
 });
 it('tính/hiển thị OVR không sửa snapshot hoặc kết quả engine',()=>{
  const match=createMatch('ovr','friendly',[createCareer('CLB thử','ovr').team,campaignOpponent(1)],17),before=structuredClone(match);
  for(const t of match.teams)for(const p of t.roster){overall(p);effectiveOverall(p,'CM');}
  expect(match).toEqual(before);expect(complete(match)).toEqual(complete(before));
  // Old catalogue is retained exclusively for compatibility; it is not a new market pool.
  expect(LEGACY_TEMPLATES).toHaveLength(60);expect(TEMPLATES.some(t=>!t.provenance)).toBe(false);
 });
});
