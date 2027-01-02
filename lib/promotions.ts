import {createHash,randomUUID} from 'node:crypto';
import {cookies} from 'next/headers';
import type {AppDatabase} from './database';
import {db,admin,sameOrigin} from './access';
import {databaseTransaction} from './database';
import {normalizeRateDetails,promotionPermissionError} from './promotion-policy';
import {writePromotion} from './promotion-write';
import {applicationScopeFromGrants} from './application-authorization';
import {readObject} from './api-input';
import type {DeleteIdentity} from './promotion-deletion';

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const uuid=/^[a-f0-9-]{36}$/i;
const companies=['fm-logistics','freight-master'];
const allowedStatus=['draft','scheduled','published','paused','expired','archived'];
type Permission={company_id:string;can_create:number;can_edit:number;can_publish:number;can_edit_rate:number;can_archive:number;can_view_applications:number;can_review_applications:number;can_download_documents:number};
async function permissions(database:AppDatabase){
 if(!await admin())return null;
 const token=(await cookies()).get('fm_admin')?.value||'';
 const hash=createHash('sha256').update(token).digest('hex');
 const root=await database.prepare('SELECT token_hash FROM admin_sessions WHERE token_hash=? AND expires_at>?').bind(hash,Date.now()).first();
 if(root)return {root:true,rows:[] as Permission[]};
 const user=await database.prepare('SELECT admin_user_id FROM admin_user_sessions WHERE token_hash=? AND expires_at>?').bind(hash,Date.now()).first<{admin_user_id:string}>();
 if(!user)return null;
 const rows=await database.prepare('SELECT company_id,can_create,can_edit,can_publish,can_edit_rate,can_archive,can_view_applications,can_review_applications,can_download_documents FROM admin_company_permissions WHERE admin_user_id=?').bind(user.admin_user_id).all<Permission>();
 return {root:false,rows:rows.results,userId:user.admin_user_id};
}
export async function promotionCompanyScope(){const result=await permissions(db());return result?{root:result.root,companyIds:result.rows.map(r=>r.company_id)}:null;}
export async function promotionAdminActor(){const result=await permissions(db());return result?{kind:result.root?'principal' as const:'admin' as const,id:result.root?null:result.userId||null}:null;}
export async function promotionDeleteIdentity():Promise<DeleteIdentity|null>{const result=await permissions(db());if(!result)return null;return {token:(await cookies()).get('fm_admin')?.value||'',root:result.root,userId:result.root?null:result.userId||null,grants:result.rows};}
export async function applicationCompanyScope(action:'view'|'review'|'download'){
 const result=await permissions(db());if(!result)return null;
 return applicationScopeFromGrants(result.root,result.rows,action);
}
function can(p:Awaited<ReturnType<typeof permissions>>,company:string,key:keyof Permission){return Boolean(p&&(p.root||p.rows.some(r=>r.company_id===company&&r[key]===1)));}
async function activateScheduled(database:AppDatabase){await database.prepare("INSERT INTO promotion_audit(id,user_id,company_id,promotion_id,action,changes_json,created_at) SELECT UUID(),NULL,company_id,id,'scheduled_published','{}',UTC_TIMESTAMP() FROM promotions WHERE deleted_at IS NULL AND status='scheduled' AND starts_on<>'' AND starts_on<=UTC_DATE()").run();await database.prepare("UPDATE promotions SET status='published',updated_at=UTC_TIMESTAMP() WHERE deleted_at IS NULL AND status='scheduled' AND starts_on<>'' AND starts_on<=UTC_DATE()").run();await database.prepare("INSERT INTO promotion_audit(id,user_id,company_id,promotion_id,action,changes_json,created_at) SELECT UUID(),NULL,company_id,id,'expired','{}',UTC_TIMESTAMP() FROM promotions WHERE deleted_at IS NULL AND status='published' AND ends_on<>'' AND ends_on<UTC_DATE()").run();await database.prepare("UPDATE promotions SET status='expired',updated_at=UTC_TIMESTAMP() WHERE deleted_at IS NULL AND status='published' AND ends_on<>'' AND ends_on<UTC_DATE()").run();}
export async function publicPromotions(limit=0){
 try{const database=db();await activateScheduled(database);const rows=await database.prepare("SELECT p.*,c.name AS company_name,i.certificate_holder,i.certificate_address,CASE WHEN i.applications_enabled=1 AND TRIM(i.certificate_holder)<>'' AND TRIM(i.certificate_address)<>'' THEN 1 ELSE 0 END AS insurance_ready FROM promotions p JOIN companies c ON c.id=p.company_id LEFT JOIN company_insurance_settings i ON i.company_id=c.id WHERE p.deleted_at IS NULL AND p.status='published' AND (p.starts_on='' OR p.starts_on<=UTC_DATE()) AND (p.ends_on='' OR p.ends_on>=UTC_DATE()) ORDER BY p.featured DESC,p.updated_at DESC LIMIT ?").bind(limit||100).all();return json({promotions:rows.results});}catch{return json({error:'No se pudieron cargar las oportunidades.'},503);}
}
export async function getPublicPromotion(slug:string){try{await activateScheduled(db());return await db().prepare("SELECT p.*,c.name AS company_name,i.certificate_holder,i.certificate_address,CASE WHEN i.applications_enabled=1 AND TRIM(i.certificate_holder)<>'' AND TRIM(i.certificate_address)<>'' THEN 1 ELSE 0 END AS insurance_ready FROM promotions p JOIN companies c ON c.id=p.company_id LEFT JOIN company_insurance_settings i ON i.company_id=c.id WHERE p.slug=? AND p.deleted_at IS NULL AND p.status='published' AND (p.starts_on='' OR p.starts_on<=UTC_DATE()) AND (p.ends_on='' OR p.ends_on>=UTC_DATE())").bind(slug).first<Record<string,any>>();}catch{return null;}}
export async function managePromotions(request:Request){
 const database=db();if(request.method!=='GET'&&!sameOrigin(request))return json({error:'Solicitud no permitida.'},403);const p=await permissions(database);if(!p)return json({error:'Acceso restringido.'},403);
 if(request.method==='GET'){
  try{
   await activateScheduled(database);
   const deleted=new URL(request.url).searchParams.get('deleted')==='1';
   const grants=deleted?p.rows.filter(row=>row.can_edit===1&&row.can_publish===1&&row.can_archive===1):p.rows;
   const condition=deleted?'p.deleted_at IS NOT NULL':'p.deleted_at IS NULL';
   const sql=`SELECT p.*,c.name AS company_name,(SELECT COUNT(*) FROM driver_applications a WHERE a.promotion_id=p.id) AS applications_count FROM promotions p JOIN companies c ON c.id=p.company_id WHERE ${condition}`;
   const rows=p.root?await database.prepare(sql+' ORDER BY p.updated_at DESC LIMIT 300').all():grants.length?await database.prepare(sql+' AND p.company_id IN ('+grants.map(()=>'?').join(',')+') ORDER BY p.updated_at DESC LIMIT 300').bind(...grants.map(row=>row.company_id)).all():{results:[]};
   const allowed=p.root?await database.prepare('SELECT id,name,dispatch_phone,dispatch_email FROM companies ORDER BY name').all():p.rows.length?await database.prepare('SELECT id,name,dispatch_phone,dispatch_email FROM companies WHERE id IN ('+p.rows.map(()=>'?').join(',')+') ORDER BY name').bind(...p.rows.map(r=>r.company_id)).all():{results:[]};
   return json({promotions:rows.results,companies:allowed.results,permissions:p.rows,root:p.root});
  }catch{return json({error:'No se pudieron cargar las publicaciones.'},503);}
 }
 let body:Record<string,unknown>|null=null;let image:File|null=null;
 try{if(request.headers.get('content-type')?.includes('multipart/form-data')){const form=await request.formData();const raw=form.get('data');body=typeof raw==='string'?JSON.parse(raw):null;const entry=form.get('image');image=entry instanceof File&&entry.size?entry:null;}else body=await readObject(request,25000);}catch{return json({error:'No se pudo leer la publicación.'},400);}
 if(!body||typeof body!=='object')return json({error:'Datos de publicación no válidos.'},400);
 const company=String(body.company_id||'');if(!companies.includes(company))return json({error:'Selecciona una empresa válida.'},400);
 const id=typeof body.id==='string'&&uuid.test(body.id)?body.id:randomUUID();const existing=await database.prepare('SELECT id,company_id,slug,image_id,status,rate_amount,rate_currency,rate_unit,deleted_at FROM promotions WHERE id=?').bind(id).first<{id:string;company_id:string;slug:string;image_id:string|null;status:string;rate_amount:number|null;rate_currency:string;rate_unit:string;deleted_at:string|null}>();
 if(existing&&existing.company_id!==company)return json({error:'La publicación pertenece a otra empresa.'},403);
 if(existing?.deleted_at)return json({error:'Esta publicación fue eliminada.'},410);
 const status=String(body.status||'draft');if(!allowedStatus.includes(status))return json({error:'Estado no válido.'},400);
 const rate=body.rate_amount===''||body.rate_amount==null?null:Number(body.rate_amount);if(rate!==null&&(!Number.isFinite(rate)||rate<0||rate>9999999999))return json({error:'La tarifa debe ser un número válido.'},400);
 const titleEs=String(body.title_es||'').trim(),titleEn=String(body.title_en||'').trim();if((status!=='draft'&&(!titleEs||!titleEn))||titleEs.length>180||titleEn.length>180)return json({error:'Escribe el título en español e inglés.'},400);
 const text=(key:string,max=500)=>{const value=String(body[key]??'').trim();return value.slice(0,max)};
 const origins=Array.isArray(body.origins)?body.origins.slice(0,20).map(v=>String(v).slice(0,180)):[];const starts=text('starts_on',10),ends=text('ends_on',10);if(starts&&!/^\d{4}-\d{2}-\d{2}$/.test(starts)||ends&&!/^\d{4}-\d{2}-\d{2}$/.test(ends)||status==='scheduled'&&!starts)return json({error:'Revisa las fechas de vigencia.'},400);
 const {currency,unit}=normalizeRateDetails(rate,text('rate_currency',3),text('rate_unit',40));
 const granted=p.root?{can_create:1,can_edit:1,can_publish:1,can_edit_rate:1,can_archive:1}:p.rows.find(row=>row.company_id===company)||{can_create:0,can_edit:0,can_publish:0,can_edit_rate:0,can_archive:0};
 const permissionError=promotionPermissionError(existing,{status,rate_amount:rate,rate_currency:currency,rate_unit:unit},granted);
 if(permissionError)return json({error:permissionError},403);
 let uploaded:{id:string;mime:string;bytes:Buffer}|null=null;
 if(image){
  if(image.size>5*1024*1024)return json({error:'La imagen no puede superar 5 MB.'},413);
  const bytes=new Uint8Array(await image.arrayBuffer());let mime='';
  if(image.type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)mime='image/jpeg';
  if(image.type==='image/png'&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))mime='image/png';
  if(image.type==='image/webp'&&new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP')mime='image/webp';
  if(!mime)return json({error:'Usa una imagen JPG, PNG o WebP válida.'},400);
  uploaded={id:randomUUID(),mime,bytes:Buffer.from(bytes)};
 }
 const slug=existing?.slug||((titleEs.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,140)||'oportunidad')+'-'+id.replace(/-/g,''));
 const now=new Date().toISOString(),imageId=uploaded?.id||(body.image_id===null?null:existing?.image_id||null);
 const vals=[company,slug,text('kind',32)||'dedicated_route',text('template',32)||'route',titleEs,titleEn,text('description_es',5000),text('description_en',5000),text('origin',180),text('destination',180),JSON.stringify(origins),text('equipment',120),text('cargo',180),text('frequency',120),starts,ends,rate,currency,unit,text('dispatch_phone',40),text('dispatch_email',254),text('contact_extra',1000),body.accepts_applications?1:0,status,body.featured?1:0,imageId,now];
 try{
  await databaseTransaction(async transaction=>{
   const latest=existing?await transaction.prepare('SELECT company_id,image_id,status,rate_amount,rate_currency,rate_unit,deleted_at FROM promotions WHERE id=? FOR UPDATE').bind(id).first<typeof existing>():null;
   if(existing&&(!latest||latest.company_id!==company||latest.deleted_at))throw Error('conflict');
   const currentPermission=promotionPermissionError(latest,{status,rate_amount:rate,rate_currency:currency,rate_unit:unit},granted);
   if(currentPermission)throw Error('permission');
   return writePromotion(transaction,{id,company,existing:latest,vals,uploaded,now,imageId,userId:p.root?null:p.userId||null,status,rate,currency,unit});
  });
  return json({ok:true,id,slug},existing?200:201);
 }catch(error){return error instanceof Error&&error.message==='permission'?json({error:'La publicación cambió; vuelve a cargarla antes de editar.'},403):json({error:'No se pudo guardar la publicación.'},503);}
}
export async function media(id:string){
 if(!uuid.test(id))return json({error:'Imagen no encontrada.'},404);
 try{
  const item=await db().prepare("SELECT m.mime_type,m.content,p.company_id,CASE WHEN p.deleted_at IS NULL AND p.status='published' AND (p.starts_on='' OR p.starts_on<=UTC_DATE()) AND (p.ends_on='' OR p.ends_on>=UTC_DATE()) THEN 'published' ELSE 'restricted' END AS status FROM promotion_media m JOIN promotions p ON p.id=m.promotion_id AND p.image_id=m.id WHERE m.id=?").bind(id).first<{mime_type:string;content:Uint8Array;company_id:string;status:string}>();
  if(!item)return json({error:'Imagen no encontrada.'},404);
  const published=item.status==='published';
  if(!published){const identity=await permissions(db());if(!identity||!can(identity,item.company_id,'can_edit'))return json({error:'Imagen no encontrada.'},404);}
  return new Response(new Uint8Array(item.content),{headers:{'Content-Type':item.mime_type,'Cache-Control':published?'public,max-age=300':'private,no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
 }catch{return json({error:'Imagen no encontrada.'},404);}
}
