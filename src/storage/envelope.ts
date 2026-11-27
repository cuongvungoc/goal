import type { Career, SaveEnvelope } from '../domain/types';
import { validateCareer, validateContent } from '../domain/validation';
export const SCHEMA_VERSION=1,MAX_IMPORT_BYTES=10*1024*1024;
/** FNV-1a detects accidental corruption; it is not an anti-cheat mechanism. */
export function checksum(value:unknown):string {const text=JSON.stringify(value);let hash=2166136261;for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}return (hash>>>0).toString(16).padStart(8,'0');}
export function seal(payload:Career,saveId:string,revision:number,updatedAt:string):SaveEnvelope {const body={schemaVersion:SCHEMA_VERSION,revision,saveId,updatedAt,payload};return {...body,checksum:checksum(body)};}
export function verify(input:unknown):SaveEnvelope {
 const e=input as SaveEnvelope;if(!e||typeof e!=='object'||!Number.isInteger(e.schemaVersion))throw new Error('Không phải bản lưu hợp lệ');
 if(e.schemaVersion>SCHEMA_VERSION)throw new Error('Schema mới hơn chưa được hỗ trợ. Bản lưu hiện tại được giữ nguyên.');
 const {checksum:sum,...body}=e;if(sum!==checksum(body))throw new Error('Checksum không khớp: dữ liệu có thể bị hỏng');
 if(e.schemaVersion!==SCHEMA_VERSION)throw new Error('Không có migration cho schema cũ này; không thay thế bản lưu hiện tại');
 if(!Number.isSafeInteger(e.revision)||e.revision<1||!/^slot-[123]$/.test(e.saveId)||typeof e.updatedAt!=='string')throw new Error('Metadata bản lưu không hợp lệ');
 validateContent();validateCareer(e.payload);return structuredClone(e);
}
export function parseImport(text:string):SaveEnvelope {if(new TextEncoder().encode(text).length>MAX_IMPORT_BYTES)throw new Error('Tệp lớn hơn giới hạn 10 MB');let input:unknown;try{input=JSON.parse(text);}catch{throw new Error('JSON không hợp lệ');}return verify(input);}
export function storageError(error:unknown):Error {if(error instanceof DOMException&&error.name==='QuotaExceededError')return new Error('Hết dung lượng lưu trữ. Hãy xuất JSON và giải phóng dung lượng; thay đổi chưa được lưu.');return error instanceof Error?error:new Error('Không thể truy cập IndexedDB');}

export interface ReplayArchive {names:[string,string];score:[number,number];tick:number;seed:number;engine:string;events:{tick:number;type:string;teamId?:string;actorIds:string[]}[]}
/** Read a historical log without invoking an engine or accepting career changes. */
export function readReplay(text:string):ReplayArchive {
 if(new TextEncoder().encode(text).length>MAX_IMPORT_BYTES)throw new Error('Tệp lớn hơn giới hạn 10 MB');
 const e=JSON.parse(text) as SaveEnvelope;const {checksum:sum,...body}=e;if(e.schemaVersion!==1||sum!==checksum(body))throw new Error('Schema hoặc checksum replay không hợp lệ');
 const s=e.payload?.match;if(!s||!Number.isInteger(s.tick)||s.tick<0||s.tick>90||s.teams?.length!==2||!Array.isArray(s.events)||s.events.length>5000)throw new Error('Tệp không có nhật ký trận hợp lệ');
 if(!Number.isInteger(s.seed)||s.seed<0||s.seed>4294967295)throw new Error('Seed replay không hợp lệ');
 const names=s.teams.map(t=>t.name);if(names.some(n=>typeof n!=='string'||n.length>64)||s.score?.length!==2||s.score.some(n=>!Number.isInteger(n)||n<0||n>90))throw new Error('Thông tin replay không hợp lệ');
 const goalCount=[0,0];let previous=0;
 for(const [i,event] of s.events.entries()){
  if(event.sequence!==i||!Number.isInteger(event.tick)||event.tick<previous||event.tick>s.tick||!['CHANCE_STARTED','BUILDUP_LOST','SHOT_OFF_TARGET','SAVE','GOAL','HALFTIME','SUBSTITUTION','FULLTIME'].includes(event.type)||!Array.isArray(event.actorIds)||event.actorIds.some(id=>typeof id!=='string'||id.length>200)||(event.teamId!==undefined&&(typeof event.teamId!=='string'||event.teamId.length>200)))throw new Error('Sự kiện replay không hợp lệ');
  previous=event.tick;if(event.type==='GOAL'){const side=s.teams.findIndex(t=>t.clubId===event.teamId);if(side<0)throw new Error('Đội ghi bàn không hợp lệ');goalCount[side]++;}
 }
 if(s.score.some((n,i)=>n!==goalCount[i]))throw new Error('Bàn thắng không khớp log');
 return {names:names as [string,string],score:s.score,tick:s.tick,seed:s.seed,engine:String(s.versions?.engine??'không rõ'),events:s.events.map(e=>({tick:e.tick,type:e.type,teamId:e.teamId,actorIds:e.actorIds}))};
}
