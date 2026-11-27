import 'fake-indexeddb/auto';
import { describe,it,expect } from 'vitest';
import { SaveDatabase } from '../src/storage/database';
import { createCareer } from '../src/domain/career';
import { execute } from '../src/application/commands';
import { complete } from '../src/engine/match';
import { checksum, parseImport, seal, storageError } from '../src/storage/envelope';
let serial=0;const database=()=>new SaveDatabase(`test-${++serial}`);
describe('Lưu trữ nguyên tử',()=>{
 it('roundtrip export/import và giới hạn',()=>{const e=seal(createCareer('CLB thử','a'),'slot-1',1,'test');expect(parseImport(JSON.stringify(e))).toEqual(e);expect(()=>parseImport('x')).toThrow('JSON');expect(()=>parseImport(' '.repeat(10*1024*1024+1))).toThrow('10 MB');const corrupt=structuredClone(e);corrupt.payload.money++;expect(()=>parseImport(JSON.stringify(corrupt))).toThrow('Checksum');const future={...e,schemaVersion:99};expect(()=>parseImport(JSON.stringify(future))).toThrow('mới hơn');const old={...e,schemaVersion:0};const {checksum:_,...body}=old;old.checksum=checksum(body);expect(()=>parseImport(JSON.stringify(old))).toThrow('migration');});
 it('quota cung cấp cách xử lý',()=>{expect(storageError(new DOMException('full','QuotaExceededError')).message).toContain('Hết dung lượng');});
 it('mua nguyên tử, lỗi sau put không sửa tiền/roster/revision',async()=>{const db=database();await db.claim('slot-1','tabA');const initial=await db.commit('slot-1','tabA',0,createCareer('CLB thử','a'));const next=execute(initial.payload,{type:'BUY',templateId:initial.payload.market[0]});await expect(db.commit('slot-1','tabA',1,next,{failAfterPut:true})).rejects.toThrow('Injected');expect((await db.read('slot-1'))!.envelope).toEqual(initial);db.close();});
 it('nhiều tab có một chủ, chuyển quyền và revision từ chối ghi cũ',async()=>{const db=database();expect(await db.claim('slot-1','A')).toBe(true);const first=await db.commit('slot-1','A',0,createCareer('CLB thử','a'));expect(await db.claim('slot-1','B')).toBe(false);await expect(db.commit('slot-1','B',1,first.payload)).rejects.toThrow('Tab khác');expect(await db.claim('slot-1','B',true)).toBe(true);await expect(db.commit('slot-1','A',1,first.payload)).rejects.toThrow();await db.commit('slot-1','B',1,first.payload);await expect(db.commit('slot-1','B',1,first.payload)).rejects.toThrow();db.close();});
 it('khôi phục đầu trận, 45, fulltime và settlement bị abort',async()=>{const db=database();await db.claim('slot-1','A');let e=await db.commit('slot-1','A',0,createCareer('CLB thử','a'));e=await db.commit('slot-1','A',e.revision,execute(e.payload,{type:'BEGIN',kind:'campaign',nodeId:1,seed:5}),{checkpoint:true});expect((await db.read('slot-1'))!.envelope.payload.match!.tick).toBe(0);e=await db.commit('slot-1','A',e.revision,execute(e.payload,{type:'TICK',all:true}));expect((await db.read('slot-1'))!.envelope.payload.match!.tick).toBe(45);const n=structuredClone(e.payload);n.match=complete(n.match!);e=await db.commit('slot-1','A',e.revision,n);const settled=execute(e.payload,{type:'SETTLE',commandId:'recover'});await expect(db.commit('slot-1','A',e.revision,settled,{failAfterPut:true})).rejects.toThrow();expect((await db.read('slot-1'))!.envelope.payload.match!.state).toBe('COMPLETED');const final=await db.commit('slot-1','A',e.revision,settled);expect(final.payload.match!.state).toBe('SETTLED');expect((await db.read('slot-1'))!.checkpoint!.payload.money).toBe(40000);db.close();});
});

it('quota thật tại put abort transaction và giữ save tốt',async()=>{
 const db=database();await db.claim('slot-1','A');const e=await db.commit('slot-1','A',0,createCareer('CLB thử','a'));
 const original=IDBObjectStore.prototype.put;
 IDBObjectStore.prototype.put=function(...args:Parameters<IDBObjectStore['put']>){if(this.name==='saves')throw new DOMException('Full','QuotaExceededError');return original.apply(this,args);};
 try{await expect(db.commit('slot-1','A',1,execute(e.payload,{type:'REST'}))).rejects.toThrow('Hết dung lượng');}finally{IDBObjectStore.prototype.put=original;}
 expect((await db.read('slot-1'))!.envelope).toEqual(e);db.close();
});

it('service lặp settlement từ snapshot cũ trả receipt đã có, import sai không đè',async()=>{
 const {GameService}=await import('../src/application/service');const db=database(),service=new GameService(db,'owner');await db.claim('slot-1','owner');let e=await db.commit('slot-1','owner',0,createCareer('CLB thử','a'));
 let c=execute(e.payload,{type:'BEGIN',kind:'campaign',nodeId:1,seed:5});c.match=complete(c.match!);e=await db.commit('slot-1','owner',e.revision,c);
 const result=await service.command(e,{type:'SETTLE',commandId:'once'});const repeat=await service.command(e,{type:'SETTLE',commandId:'duplicate'});expect(repeat).toEqual(result);
 await expect(service.import('slot-1','{"schemaVersion":999}',true)).rejects.toThrow('mới hơn');expect((await db.read('slot-1'))!.envelope).toEqual(result);db.close();
});

it('replay engine cũ đọc log được, không nhập để mô phỏng hoặc nhận thưởng',async()=>{
 const {readReplay}=await import('../src/storage/envelope');const c=execute(createCareer('CLB thử','old'),{type:'BEGIN',kind:'campaign',nodeId:1,seed:7});c.match=complete(c.match!);c.match.versions.engine='0.0.1';const text=JSON.stringify(seal(c,'slot-1',1,'old'));
 expect(()=>parseImport(text)).toThrow('phiên bản');expect(readReplay(text).events).toHaveLength(c.match.events.length);expect(readReplay(text).score).toEqual(c.match.score);
});

it('checksum hợp lệ vẫn phải qua validation sâu trước import',()=>{
 const cases=[(c:ReturnType<typeof createCareer>)=>{c.team.tactics.attack='constructor' as never;},(c:ReturnType<typeof createCareer>)=>{delete (c.tacticProgress as Partial<typeof c.tacticProgress>).wings;},(c:ReturnType<typeof createCareer>)=>{c.seasonHistory=[{seasonId:'x',tier:0,rank:{} as never}];}];
 for(const change of cases){const c=createCareer('CLB thử','bad');change(c);expect(()=>parseImport(JSON.stringify(seal(c,'slot-1',1,'test')))).toThrow('Dữ liệu không hợp lệ');}
});
