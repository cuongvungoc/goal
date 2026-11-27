import 'fake-indexeddb/auto';
import { expect,it } from 'vitest';
import { LEGACY_TEMPLATES } from '../src/content/legacy-players';
import fixture from './fixtures/legacy-save.json';
import { advance,complete } from '../src/engine/match';
import { execute } from '../src/application/commands';
import { checksum,parseImport,seal } from '../src/storage/envelope';
import { SaveDatabase } from '../src/storage/database';
import { GameService } from '../src/application/service';
import { refreshMarket } from '../src/domain/career';

it('bản lưu từ commit afad88b giữ nguyên đầu trận, giờ nghỉ, kết thúc và quyết toán',async()=>{
 expect(checksum(LEGACY_TEMPLATES)).toBe(fixture.legacyCatalogHash);
 const save=parseImport(JSON.stringify(fixture.started)),match=save.payload.match!;
 expect(save).toEqual(fixture.started);
 expect(checksum(advance(match,true))).toBe(fixture.halfHash);
 const full=complete(match);expect(checksum(full)).toBe(fixture.fullHash);
 const settled=execute({...save.payload,match:full},{type:'SETTLE',commandId:'legacy-settle'});
 expect(checksum(settled)).toBe(fixture.settledHash);
 for(const state of [match,advance(match,true),full,settled.match!]){
  const payload=state.state==='SETTLED'?settled:{...save.payload,match:state};
  expect(parseImport(JSON.stringify(seal(payload,'slot-1',4,'test'))).payload.match).toEqual(state);
 }
 const db=new SaveDatabase('legacy-v020'),service=new GameService(db,'owner');
 const imported=await service.import('slot-1',JSON.stringify(fixture.started),false);
 expect((await service.load('slot-1')).save).toEqual(imported);
 const updated=structuredClone(imported.payload);refreshMarket(updated);
 expect(updated.market).toHaveLength(6);expect(updated.market.every(id=>id.startsWith('real-'))).toBe(true);
 // A checksum-valid but incompatible content version is rejected before any write.
 updated.match!.versions.content='99.0.0';await expect(service.import('slot-1',JSON.stringify(seal(updated,'slot-1',5,'bad')),true)).rejects.toThrow('phiên bản');
 expect((await db.read('slot-1'))!.envelope).toEqual(imported);db.close();
});
