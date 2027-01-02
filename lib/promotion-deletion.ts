import {createHash,createHmac,randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import type {AppDatabase} from './database';

type Grant={company_id:string;can_edit:number;can_publish:number;can_archive:number};
export type DeleteIdentity={token:string;root:boolean;userId:string|null;grants:Grant[]};
type Services={database:AppDatabase;transaction:<T>(work:(database:AppDatabase)=>Promise<T>)=>Promise<T>;identity:()=>Promise<DeleteIdentity|null>;sameOrigin:(request:Request)=>boolean;readObject:(request:Request,maxBytes:number)=>Promise<Record<string,unknown>|null>;allowChallenge:(key:string,max:number)=>Promise<boolean>;now?:()=>number};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const sessionHash=(token:string)=>createHash('sha256').update(token).digest('hex');
const pinDigest=(token:string,promotionId:string,challengeId:string,pin:string)=>createHmac('sha256',token).update(`delete:${promotionId}:${challengeId}:${pin}`).digest('hex');
export function canDeletePromotion(identity:DeleteIdentity,companyId:string){return identity.root||identity.grants.some(row=>row.company_id===companyId&&row.can_edit===1&&row.can_publish===1&&row.can_archive===1);}

export async function issueDeleteChallenge(request:Request,services:Services){
 if(!services.sameOrigin(request))return json({error:'Solicitud no permitida.'},403);
 const identity=await services.identity();if(!identity)return json({error:'Acceso restringido.'},403);
 const body=await services.readObject(request,500),id=typeof body?.id==='string'?body.id:'';
 if(!uuid.test(id))return json({error:'Publicación no válida.'},400);
 const item=await services.database.prepare('SELECT p.id,p.company_id,p.title_es,c.name AS company_name,(SELECT COUNT(*) FROM driver_applications a WHERE a.promotion_id=p.id) AS applications_count FROM promotions p JOIN companies c ON c.id=p.company_id WHERE p.id=? AND p.deleted_at IS NULL').bind(id).first<{id:string;company_id:string;title_es:string;company_name:string;applications_count:number}>();
 if(!item)return json({error:'Publicación no encontrada.'},404);
 if(!canDeletePromotion(identity,item.company_id))return json({error:'Acceso restringido.'},403);
 const hash=sessionHash(identity.token);
 if(!await services.allowChallenge('promotion:delete:'+hash,5))return json({error:'Demasiados intentos. Intenta más tarde.'},429);
 const challengeId=randomUUID(),pin=String(randomInt(100000,1000000)),now=services.now?.()??Date.now(),created=new Date(now).toISOString(),expiresAt=now+5*60_000;
 await services.transaction(async database=>{
  await database.prepare('UPDATE promotion_delete_challenges SET used_at=? WHERE promotion_id=? AND session_hash=? AND used_at IS NULL').bind(created,id,hash).run();
  await database.prepare('INSERT INTO promotion_delete_challenges(id,promotion_id,session_hash,pin_digest,attempts,expires_at,used_at,created_at) VALUES(?,?,?,?,0,?,NULL,?)').bind(challengeId,id,hash,pinDigest(identity.token,id,challengeId,pin),expiresAt,created).run();
 });
 return json({id:item.id,challenge_id:challengeId,pin,expires_at:expiresAt,publication:{title:item.title_es,company:item.company_name,applications_count:item.applications_count}});
}

export async function confirmPromotionDelete(request:Request,services:Services){
 if(!services.sameOrigin(request))return json({error:'Solicitud no permitida.'},403);
 const identity=await services.identity();if(!identity)return json({error:'Acceso restringido.'},403);
 const body=await services.readObject(request,500),id=typeof body?.id==='string'?body.id:'',challengeId=typeof body?.challenge_id==='string'?body.challenge_id:'',pin=typeof body?.pin==='string'?body.pin:'';
 if(!uuid.test(id)||!uuid.test(challengeId)||!/^\d{6}$/.test(pin))return json({error:'PIN inválido o vencido.'},400);
 const now=services.now?.()??Date.now(),stamp=new Date(now).toISOString(),hash=sessionHash(identity.token);
 const result=await services.transaction(async database=>{
  const item=await database.prepare('SELECT id,company_id,status,deleted_at FROM promotions WHERE id=? FOR UPDATE').bind(id).first<{id:string;company_id:string;status:string;deleted_at:string|null}>();
  if(!item||item.deleted_at)return {error:'Publicación no encontrada.',status:404};
  if(!canDeletePromotion(identity,item.company_id))return {error:'Acceso restringido.',status:403};
  const challenge=await database.prepare('SELECT pin_digest,attempts,expires_at,used_at FROM promotion_delete_challenges WHERE id=? AND promotion_id=? AND session_hash=? FOR UPDATE').bind(challengeId,id,hash).first<{pin_digest:string;attempts:number;expires_at:number;used_at:string|null}>();
  if(!challenge||challenge.used_at||challenge.expires_at<=now||challenge.attempts>=5)return {error:'PIN inválido o vencido.',status:410};
  const expected=Buffer.from(challenge.pin_digest,'hex'),actual=Buffer.from(pinDigest(identity.token,id,challengeId,pin),'hex');
  if(expected.length!==actual.length||!timingSafeEqual(expected,actual)){
   await database.prepare('UPDATE promotion_delete_challenges SET attempts=attempts+1,used_at=CASE WHEN attempts+1>=5 THEN ? ELSE used_at END WHERE id=?').bind(stamp,challengeId).run();
   return {error:'PIN incorrecto.',status:403};
  }
  await database.prepare('UPDATE promotion_delete_challenges SET used_at=? WHERE id=?').bind(stamp,challengeId).run();
  await database.prepare('UPDATE promotions SET deleted_at=?,deleted_by=?,updated_at=? WHERE id=? AND deleted_at IS NULL').bind(stamp,identity.userId,stamp,id).run();
  await database.prepare('INSERT INTO promotion_audit(id,user_id,company_id,promotion_id,action,changes_json,created_at) VALUES(?,?,?,?,?,?,?)').bind(randomUUID(),identity.userId,item.company_id,id,'deleted',JSON.stringify({previous_status:item.status,actor:identity.root?'principal':'admin'}),stamp).run();
  return {ok:true};
 });
 return 'error' in result?json({error:result.error},result.status):json({ok:true});
}
