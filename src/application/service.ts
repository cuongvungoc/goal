import { createCareer } from '../domain/career';
import { execute, type Command } from './commands';
import type { SaveEnvelope } from '../domain/types';
import { SaveDatabase } from '../storage/database';
import { parseImport, verify } from '../storage/envelope';
export class GameService {
 readonly owner:string;private queue:Promise<unknown>=Promise.resolve();
 constructor(readonly db=new SaveDatabase(),owner:string=crypto.randomUUID()){this.owner=owner;}
 async create(slot:string,name:string):Promise<SaveEnvelope>{if(await this.db.read(slot))throw new Error('Ô lưu đã có CLB. Hãy chọn ô trống hoặc nhập với xác nhận thay thế.');if(!await this.db.claim(slot,this.owner))throw new Error('Ô lưu đang được tab khác sử dụng');return this.db.commit(slot,this.owner,0,createCareer(name,crypto.randomUUID()));}
 async load(slot:string,force=false):Promise<{save?:SaveEnvelope;writable:boolean}> {const row=await this.db.read(slot);const writable=await this.db.claim(slot,this.owner,force);let save=row?.envelope;if(save?.payload.match?.state==='COMPLETED'&&writable)save=await this.db.commit(slot,this.owner,save.revision,execute(save.payload,{type:'SETTLE',commandId:`recover:${save.payload.match.matchId}`}));return {save,writable};}
 command(save:SaveEnvelope,command:Command):Promise<SaveEnvelope> {
  const task=async()=>{if(command.type==='SETTLE'&&save.payload.match){const latest=await this.db.read(save.saveId);if(latest?.envelope.payload.settlements.some(s=>s.matchId===save.payload.match!.matchId))return latest.envelope;}const payload=execute(save.payload,command);return this.db.commit(save.saveId,this.owner,save.revision,payload,{checkpoint:command.type==='BEGIN'});};
  const next=this.queue.then(task,task);this.queue=next.catch(()=>{});return next;
 }
 async import(slot:string,text:string,replace:boolean):Promise<SaveEnvelope>{const incoming=parseImport(text);const existing=(await this.db.list()).find(r=>r.id===slot);if(existing&&!replace)throw new Error('Cần xem trước và xác nhận thay thế ô lưu');if(!await this.db.claim(slot,this.owner))throw new Error('Tab khác đang giữ quyền ghi. Chuyển quyền trước khi nhập.');return this.db.commit(slot,this.owner,existing?.envelope.revision??0,incoming.payload,{restore:true});}
 async restore(save:SaveEnvelope):Promise<SaveEnvelope>{const row=await this.db.read(save.saveId);if(!row?.checkpoint)throw new Error('Chưa có checkpoint trước trận');const checkpoint=verify(row.checkpoint);return this.db.commit(save.saveId,this.owner,save.revision,checkpoint.payload);}
}
