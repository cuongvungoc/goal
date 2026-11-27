import type { Career, SaveEnvelope } from '../domain/types';
import { seal, storageError, verify } from './envelope';
export class ConflictError extends Error {constructor(message='Tab khác đang giữ quyền ghi hoặc bản lưu đã thay đổi. Hãy tải lại rồi chuyển quyền.'){super(message);this.name='ConflictError';}}
export interface SaveRow {id:string;envelope:SaveEnvelope;checkpoint?:SaveEnvelope}
export class SaveDatabase {
 private db?:IDBDatabase;
 constructor(private name='cau-truong-v1'){}
 async open():Promise<void> {if(this.db)return;this.db=await new Promise((resolve,reject)=>{const r=indexedDB.open(this.name,1);r.onupgradeneeded=()=>{r.result.createObjectStore('saves',{keyPath:'id'});r.result.createObjectStore('leases',{keyPath:'id'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('IndexedDB đang bị tab cũ giữ; hãy đóng tab đó'));});this.db.onversionchange=()=>{this.db?.close();this.db=undefined;};}
 close():void {this.db?.close();this.db=undefined;}
 async list():Promise<SaveRow[]> {await this.open();return new Promise((resolve,reject)=>{const tx=this.db!.transaction('saves','readonly'),r=tx.objectStore('saves').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
 async read(id:string):Promise<SaveRow|undefined>{await this.open();return new Promise((resolve,reject)=>{const r=this.db!.transaction('saves','readonly').objectStore('saves').get(id);r.onsuccess=()=>{try{const row=r.result as SaveRow|undefined;if(row)verify(row.envelope);resolve(row);}catch(e){reject(e);}};r.onerror=()=>reject(r.error);});}
 async claim(id:string,owner:string,force=false):Promise<boolean>{await this.open();return new Promise((resolve,reject)=>{const tx=this.db!.transaction('leases','readwrite'),store=tx.objectStore('leases'),r=store.get(id);let acquired=false;r.onsuccess=()=>{if(!r.result||r.result.owner===owner||force){store.put({id,owner});acquired=true;}};tx.oncomplete=()=>resolve(acquired);tx.onabort=()=>reject(storageError(tx.error));tx.onerror=()=>{};});}
 async release(id:string,owner:string):Promise<void>{await this.open();return new Promise((resolve,reject)=>{const tx=this.db!.transaction('leases','readwrite'),store=tx.objectStore('leases'),r=store.get(id);r.onsuccess=()=>{if(r.result?.owner===owner)store.delete(id);};tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});}
 /** All domain work, validation, hashing and NPC simulation precede this transaction. */
 async commit(id:string,owner:string,expectedRevision:number,payload:Career,options:{checkpoint?:boolean;restore?:boolean;failAfterPut?:boolean}={}):Promise<SaveEnvelope>{
  const envelope=seal(payload,id,expectedRevision+1,new Date().toISOString());verify(envelope);await this.open();
  return new Promise((resolve,reject)=>{
   const tx=this.db!.transaction(['saves','leases'],'readwrite'),saves=tx.objectStore('saves'),rowRequest=saves.get(id),leaseRequest=tx.objectStore('leases').get(id);let failure:Error|undefined;
   const abort=(error:Error)=>{failure=error;tx.abort();};
   // Requests are scheduled synchronously. No await can let the transaction go inactive.
   leaseRequest.onsuccess=()=>{
    const row=rowRequest.result as SaveRow|undefined;
    if(leaseRequest.result?.owner!==owner||(row?.envelope.revision??0)!==expectedRevision){abort(new ConflictError());return;}
    if(row)try{verify(row.envelope);}catch(error){if(!options.restore){abort(storageError(error));return;}}
    try{saves.put({id,envelope,checkpoint:options.checkpoint?row?.envelope:options.restore?undefined:row?.checkpoint});if(options.failAfterPut)abort(new Error('Injected write failure'));}catch(error){abort(storageError(error));}
   };
   tx.oncomplete=()=>resolve(envelope);tx.onabort=()=>reject(failure??storageError(tx.error));tx.onerror=()=>{};
  });
 }
}
