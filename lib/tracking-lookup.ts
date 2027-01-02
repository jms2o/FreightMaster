import {createHash} from 'node:crypto';
import type {AppDatabase} from './database';
import {TRACKING_PATTERN} from './application-tracking.ts';
import {APPLICATION_STATUSES} from './recruitment.ts';

type Services={database:AppDatabase;sameOrigin:(request:Request)=>boolean;allow:(key:string,max:number)=>Promise<boolean>;readObject:(request:Request,maxBytes:number)=>Promise<Record<string,unknown>|null>};
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
const unavailable=()=>reply({error:'No encontramos una solicitud con ese folio.'},404);

export async function lookupTracking(request:Request,services:Services){
 if(!services.sameOrigin(request))return reply({error:'Solicitud no permitida.'},403);
 const ip=request.headers.get('cf-connecting-ip')||request.headers.get('x-real-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'shared';
 const key=createHash('sha256').update(ip).digest('hex');
 if(!await services.allow('tracking:global',200)||!await services.allow('tracking:ip:'+key,10))return reply({error:'Intenta de nuevo más tarde.'},429);
 const body=await services.readObject(request,300);
 const folio=typeof body?.folio==='string'?body.folio.trim().toUpperCase():'';
 if(!TRACKING_PATTERN.test(folio))return unavailable();
 try{
  const application=await services.database.prepare('SELECT id,status,created_at,updated_at FROM driver_applications WHERE tracking_number=?').bind(folio).first<{id:string;status:string;created_at:string;updated_at:string}>();
  if(!application||!APPLICATION_STATUSES.includes(application.status as typeof APPLICATION_STATUSES[number]))return unavailable();
  const rows=await services.database.prepare('SELECT to_status AS status,created_at AS at FROM driver_application_status_history WHERE application_id=? ORDER BY created_at,id').bind(application.id).all<{status:string;at:string}>();
  const history=rows.results.filter(row=>APPLICATION_STATUSES.includes(row.status as typeof APPLICATION_STATUSES[number]));
  return reply({status:application.status,created_at:application.created_at,updated_at:application.updated_at,history:history.length?history:[{status:application.status,at:application.updated_at}]});
 }catch{return reply({error:'No pudimos consultar el seguimiento. Intenta más tarde.'},503);}
}
