import {randomBytes} from 'node:crypto';
import type {AppDatabase} from './database';

export const TRACKING_PATTERN=/^(?:FM|FML|REV)-\d{4}(?:-[A-F0-9]{4}){5}$/;
export function trackingPrefix(companyId:string|null){return companyId==='freight-master'?'FM':companyId==='fm-logistics'?'FML':'REV';}
export function newTrackingNumber(companyId:string|null,createdAt:string){
 const year=/^\d{4}/.exec(createdAt)?.[0]||String(new Date().getUTCFullYear());
 const random=randomBytes(10).toString('hex').toUpperCase().match(/.{4}/g)!.join('-');
 return `${trackingPrefix(companyId)}-${year}-${random}`;
}
export function isTrackingCollision(error:unknown){const candidate=error as {code?:string;message?:string};return candidate?.code==='ER_DUP_ENTRY'&&/application_tracking_number|tracking_number/i.test(candidate.message||'');}
export async function insertApplicationWithTracking(database:AppDatabase,sql:string,values:unknown[],companyId:string|null,createdAt:string){
 for(let attempt=0;attempt<5;attempt++){
  const tracking=newTrackingNumber(companyId,createdAt);
  try{await database.prepare(sql).bind(...values,tracking).run();return tracking;}
  catch(error){if(!isTrackingCollision(error)||attempt===4)throw error;}
 }
 throw Error('No se pudo crear un folio único.');
}
