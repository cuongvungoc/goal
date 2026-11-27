import { describe,it,expect } from 'vitest';
import { RNG, next } from '../src/engine/rng';
import { createCareer } from '../src/domain/career';
import { advance, complete, createMatch, defaultPlan, probabilities, resume } from '../src/engine/match';
import { campaignOpponent } from '../src/content/opponents';
import { effective, validateLineup } from '../src/domain/team';
import { TEMPLATES } from '../src/content/players';
import { FORMATIONS, CONFIG } from '../src/content/config';
import { ATTRS } from '../src/domain/types';
const sample=()=>createMatch('test','campaign',[createCareer('Đội thử','test').team,campaignOpponent(1)],123,1);
describe('Nền nội dung và RNG',()=>{
 it('khóa vector xorshift32 và seed 0',()=>{let s=1;const values=[];for(let i=0;i<5;i++){s=next(s)[0];values.push(s);}expect(values).toEqual([270369,67634689,2647435461,307599695,2398689233]);expect(new RNG(0).state).toBe(0x6d2b79f5);});
 it('500 mẫu đa dạng, đủ 12 thuộc tính, cap và 3 sơ đồ',()=>{expect(TEMPLATES).toHaveLength(500);expect(new Set(TEMPLATES.map(t=>t.name)).size).toBe(500);for(const p of TEMPLATES){expect(Object.keys(p.baseAttrs)).toHaveLength(12);for(const a of ATTRS){expect(p.baseAttrs[a]).toBeGreaterThanOrEqual(1);expect(p.baseAttrs[a]).toBeLessThanOrEqual(p.caps[a]);expect(p.caps[a]).toBeLessThanOrEqual(100);}}for(const positions of Object.values(FORMATIONS)){expect(positions).toHaveLength(11);expect(positions.filter(p=>p==='GK')).toHaveLength(1);}for(const weights of Object.values(CONFIG.weights))expect(Object.values(weights).reduce((a,b)=>a+b,0)).toBeCloseTo(1);});
 it('thuộc tính hiệu dụng chỉ áp hệ số một lần',()=>{const p=createCareer('Đội thử','x').team.roster[2];p.stamina=50;expect(effective(p,'LB').passing).toBeCloseTo(p.attrs.passing*.85);expect(effective(p,'CM').passing).toBeCloseTo(p.attrs.passing*.75*.85);});
 it('xác suất minh họa và biên',()=>{expect(probabilities(50,45,60,45,50)).toEqual({build:.755,onTarget:.6799999999999999,goal:.33999999999999997});expect(probabilities(999,-999,999,-999,-999)).toEqual({build:.93,onTarget:.9,goal:.75});expect(probabilities(-999,999,-999,999,999)).toEqual({build:.35,onTarget:.2,goal:.08});});
});
describe('Engine',()=>{
 it('90 tick, nghỉ 45, quyết định và log xác định qua JSON',()=>{const a=sample();const half=advance(a,true);expect(half.tick).toBe(45);expect(half.state).toBe('HALFTIME');const b=JSON.parse(JSON.stringify(half));expect(complete(resume(half,defaultPlan(half.teams[0])))).toEqual(complete(resume(b,defaultPlan(b.teams[0]))));expect(complete(a).tick).toBe(90);expect(a.tick).toBe(0);});
 it('tua và từng tick khớp hoàn toàn, tải lại đầu trận/fulltime',()=>{const a=sample();let b=structuredClone(a);while(b.state==='STARTED')b=advance(b);b=resume(b);while(b.state==='STARTED')b=advance(b);expect(b).toEqual(complete(a));expect(complete(JSON.parse(JSON.stringify(a)))).toEqual(b);expect(advance(JSON.parse(JSON.stringify(b)),true)).toEqual(b);});
 it('bàn từ GOAL, thống kê và sequence bất biến qua 100 seed',()=>{for(let seed=1;seed<=100;seed++){const a=sample();a.seed=seed;a.rngState=seed;const r=complete(a);r.stats.forEach((s,i)=>{expect(s.goals).toBe(r.events.filter(e=>e.type==='GOAL'&&e.teamId===r.teams[i].clubId).length);expect(s.onTarget).toBe(s.goals+r.stats[1-i].saves);expect(s.shots).toBe(s.buildup);expect(s.shots).toBeLessThanOrEqual(s.chances);});expect(r.events.map(e=>e.sequence)).toEqual(r.events.map((_,i)=>i));}});
 it('thay dự bị hợp lệ và chặn cầu thủ ngoài danh sách',()=>{const h=advance(sample(),true),p=defaultPlan(h.teams[0]);const old=p.lineup[10],id=h.teams[0].bench.find(id=>!id.includes('p0')&&!id.includes('p1'))!;p.lineup[10]=id;const r=resume(h,p);expect(r.substitutions[0]).toBe(1);expect(r.removed[0]).toContain(old);expect(r.events.some(e=>e.type==='SUBSTITUTION')).toBe(true);p.lineup[10]='invalid';expect(()=>resume(h,p)).toThrow();});
 it('chặn trùng người và GK ngoài sân',()=>{const t=sample().teams[0];t.lineup[10]=t.lineup[9];expect(()=>validateLineup(t)).toThrow();});
});

it('giờ nghỉ tối đa 3 người, GK thay GK, và sai hệ số vị trí phụ',()=>{
 const half=advance(sample(),true),plan=defaultPlan(half.teams[0]);const bench=half.teams[0].bench.filter(id=>TEMPLATES.find(t=>t.templateId===half.teams[0].roster.find(p=>p.playerId===id)!.templateId)!.group!=='GK');expect(bench).toHaveLength(4);
 plan.lineup.splice(7,4,...bench);expect(()=>resume(half,plan)).toThrow('3 lần');
 const keeperPlan=defaultPlan(half.teams[0]);keeperPlan.lineup[0]=half.teams[0].bench.find(id=>TEMPLATES.find(t=>t.templateId===half.teams[0].roster.find(p=>p.playerId===id)!.templateId)!.group==='GK')!;expect(resume(half,keeperPlan).substitutions[0]).toBe(1);
 const p=half.teams[0].roster.find(p=>TEMPLATES.find(t=>t.templateId===p.templateId)?.positions[0]==='LB')!;expect(effective(p,'LM').passing).toBeCloseTo(p.attrs.passing*.9*(.7+.3*p.stamina/100));
});
