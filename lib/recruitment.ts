import type {AppDatabase} from './database';
import {insertApplicationWithTracking} from './application-tracking.ts';
import {TRACKING_PATTERN} from './application-tracking.ts';
import {DRIVER_REQUIREMENTS,MAX_DOCUMENT_BYTES,MAX_APPLICATION_BYTES,APPLICATION_STATUSES,STATUS_LABELS} from './recruitment-constants.ts';
import type {ApplicationStatus,RequirementKey} from './recruitment-constants.ts';
export {DRIVER_REQUIREMENTS,MAX_DOCUMENT_BYTES,MAX_APPLICATION_BYTES,APPLICATION_STATUSES,STATUS_LABELS};
export type {ApplicationStatus,RequirementKey};

export const CERTIFICATE_HOLDER = 'FREIGHTMASTER USA';
export const CERTIFICATE_ADDRESS = '950 Houston Northcutt Blvd, Mount Pleasant, SC 29464';
type DocumentUpload = {kind:RequirementKey;filename:string;mime:string;bytes:Uint8Array};
type SavedVersion={id:string;kind:RequirementKey;company_id:string;filename:string;mime_type:string;byte_size:number;content:Uint8Array;valid_until:string};
export type ValidApplication = {name:string;email:string;phone:string;company:string;promotionId:string;documents:DocumentUpload[]};
export type RecruitmentServices = {
  database:AppDatabase;
  transaction:<T>(work:(database:AppDatabase)=>Promise<T>)=>Promise<T>;
  isAdmin:()=>Promise<boolean>;
  sameOrigin:(request:Request)=>boolean;
  allowSubmission:(request:Request)=>Promise<boolean>;
  readObject:(request:Request,maxBytes:number)=>Promise<Record<string,unknown>|null>;
  applicationScope:(action:'view'|'review'|'download')=>Promise<{root:boolean;companyIds:string[]}|null>;
  canAccessApplication:(id:string,action:'review'|'download')=>Promise<boolean>;
  driverIdentity:(request:Request)=>Promise<{id:string}|null>;
  actorIdentity?:()=>Promise<{kind:'principal'|'admin';id:string|null}|null>;
};
class ApplicationError extends Error {
  status:number;
  constructor(message:string,status=400){super(message);this.status=status;}
}
const privateHeaders = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:privateHeaders});
const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

async function limitedFormData(request:Request){
  if(!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data;'))throw new ApplicationError('Envía la solicitud junto con sus documentos.');
  const size=Number(request.headers.get('content-length')||0);
  if(size>MAX_APPLICATION_BYTES)throw new ApplicationError('La solicitud supera el tamaño permitido.',413);
  const reader=request.body?.getReader();
  if(!reader)throw new ApplicationError('La solicitud está vacía.');
  const chunks:Uint8Array[]=[];let total=0;
  while(true){
    const {done,value}=await reader.read();if(done)break;
    total+=value.byteLength;
    if(total>MAX_APPLICATION_BYTES){await reader.cancel();throw new ApplicationError('La solicitud supera el tamaño permitido.',413);}
    chunks.push(value);
  }
  const bytes=new Uint8Array(total);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  try{return await new Response(bytes,{headers:{'content-type':request.headers.get('content-type')!}}).formData();}
  catch{throw new ApplicationError('No se pudo leer la solicitud. Vuelve a seleccionar tus documentos.');}
}
function textField(form:FormData,key:string,max:number,required=true){
  const entries=form.getAll(key);
  if(entries.length>1||entries.some(value=>typeof value!=='string'))throw new ApplicationError('Revisa los datos de contacto.');
  const value=String(entries[0]??'').trim();
  if((required&&value.length<2)||value.length>max||/[\u0000-\u001f\u007f]/.test(value))throw new ApplicationError('Completa los datos de contacto con valores válidos.');
  return value;
}
export async function validateApplication(form:FormData,reusableKinds=new Set<string>()):Promise<ValidApplication>{
  if(form.get('website'))throw new ApplicationError('No se pudo procesar la solicitud.');
  const allowed=new Set(['name','email','phone','company','promotion_id','consent','website','reuse_consent','save_documents',...DRIVER_REQUIREMENTS.flatMap(r=>[r.key,`valid_until_${r.key}`])]);
  for(const key of form.keys())if(!allowed.has(key))throw new ApplicationError('La solicitud contiene campos no permitidos.');
  const name=textField(form,'name',100),email=textField(form,'email',254),phone=textField(form,'phone',40),company=textField(form,'company',150,false);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[+\d().\s-]{7,40}$/.test(phone)||phone.replace(/\D/g,'').length<7)throw new ApplicationError('Revisa el correo y el teléfono de contacto.');
  if(form.getAll('consent').length!==1||form.get('consent')!=='yes')throw new ApplicationError('Confirma que autorizas la revisión de tu solicitud.');
  const documents:DocumentUpload[]=[];
  for(const requirement of DRIVER_REQUIREMENTS){
    const entries=form.getAll(requirement.key),file=entries[0];
    if(reusableKinds.has(requirement.key)&&(entries.length===0||(entries.length===1&&file instanceof File&&file.size===0)))continue;
    if(entries.length!==1||!(file instanceof File)||file.size===0)throw new ApplicationError(`Adjunta el documento ${requirement.label}.`);
    if(file.size>MAX_DOCUMENT_BYTES)throw new ApplicationError(`${requirement.label}: el máximo por archivo es 3 MB.`,413);
    const bytes=new Uint8Array(await file.arrayBuffer());
    const ext=file.name.split('.').pop()?.toLowerCase();let mime='';
    if(ext==='pdf'&&new TextDecoder().decode(bytes.slice(0,5))==='%PDF-')mime='application/pdf';
    else if((ext==='jpg'||ext==='jpeg')&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)mime='image/jpeg';
    else if(ext==='png'&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))mime='image/png';
    if(!mime||(file.type&&file.type!==mime&&file.type!=='application/octet-stream'))throw new ApplicationError(`${requirement.label}: usa un PDF, JPG o PNG válido.`);
    // The original filename is never used as a path or a download header.
    documents.push({kind:requirement.key,filename:`${requirement.key}.${mime==='application/pdf'?'pdf':mime==='image/png'?'png':'jpg'}`,mime,bytes});
  }
  const promotionId=textField(form,'promotion_id',36,false);
  if(promotionId&&!uuidPattern.test(promotionId))throw new ApplicationError('La promoción no es válida.');
  return {name,email,phone,company,promotionId,documents};
}
export async function submitApplication(request:Request,services:RecruitmentServices){
  if(!services.sameOrigin(request))return json({error:'Solicitud no permitida.'},403);
  try{
    if(!await services.allowSubmission(request))return json({error:'Has alcanzado el límite de solicitudes. Intenta más tarde.'},429);
    const form=await limitedFormData(request);
    const requestedPromotion=textField(form,'promotion_id',36,false);
    if(requestedPromotion&&!uuidPattern.test(requestedPromotion))throw new ApplicationError('La promoción no es válida.');
    let promotion:{id:string;company_id:string;company_name:string;title_es:string}|null=null;
    if(requestedPromotion){
      promotion=await services.database.prepare("SELECT p.id,p.company_id,c.name AS company_name,p.title_es FROM promotions p JOIN companies c ON c.id=p.company_id WHERE p.id=? AND p.deleted_at IS NULL AND p.accepts_applications=1 AND p.status='published' AND (p.starts_on='' OR p.starts_on<=UTC_DATE()) AND (p.ends_on='' OR p.ends_on>=UTC_DATE())").bind(requestedPromotion).first<{id:string;company_id:string;company_name:string;title_es:string}>();
      if(!promotion)return json({error:'Esta oportunidad ya no recibe postulaciones.'},410);
    }
    const recipient=promotion?.company_id||'freight-master',driver=await services.driverIdentity(request);
    const reuse=form.get('reuse_consent')==='yes';
    if(reuse&&!driver)throw new ApplicationError('Inicia sesión como chofer para reutilizar documentos.',403);
    const saved=new Map<string,SavedVersion>();
    if(reuse&&driver)for(const requirement of DRIVER_REQUIREMENTS){
      const companyId=requirement.key==='insurance'?recipient:'';
      const version=await services.database.prepare('SELECT id,kind,company_id,filename,mime_type,byte_size,content,valid_until FROM driver_document_versions WHERE driver_id=? AND kind=? AND company_id=? AND valid_until>=UTC_DATE() ORDER BY created_at DESC LIMIT 1').bind(driver.id,requirement.key,companyId).first<SavedVersion>();
      if(version)saved.set(requirement.key,version);
    }
    const application=await validateApplication(form,new Set(saved.keys()));
    const save=form.get('save_documents')==='yes';
    if(save&&!driver)throw new ApplicationError('Inicia sesión como chofer para guardar versiones de documentos.',403);
    const today=new Date().toISOString().slice(0,10);
    if(save)for(const document of application.documents){const until=textField(form,`valid_until_${document.kind}`,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(until)||until<today||Number.isNaN(Date.parse(until)))throw new ApplicationError('Indica la vigencia de cada documento que deseas guardar.');}
    const id=crypto.randomUUID(),created=new Date().toISOString();
    const tracking=await services.transaction(async database=>{
      const insurance=await database.prepare('SELECT certificate_holder,certificate_address,applications_enabled FROM company_insurance_settings WHERE company_id=?').bind(recipient).first<{certificate_holder:string;certificate_address:string;applications_enabled:number}>();
      if(!insurance||insurance.applications_enabled!==1||!insurance.certificate_holder.trim()||!insurance.certificate_address.trim())throw new ApplicationError('Postulación deshabilitada: faltan los datos oficiales de seguro de la empresa. / Applications disabled: official company insurance details are missing.',409);
      const folio=await insertApplicationWithTracking(database,'INSERT INTO driver_applications(id,name,email,phone,company,status,consented_at,created_at,updated_at,company_id,promotion_id,tracking_number) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',[id,application.name,application.email,application.phone,application.company,'new',created,created,created,recipient,promotion?.id||null],recipient,created);
      await database.prepare('INSERT INTO driver_application_status_history(id,application_id,from_status,to_status,actor_kind,admin_user_id,created_at) VALUES(?,?,NULL,?,\'applicant\',NULL,?)').bind(crypto.randomUUID(),id,'new',created).run();
      for(const document of application.documents){
        const documentId=crypto.randomUUID();
        await database.prepare('INSERT INTO driver_application_documents(id,application_id,kind,filename,mime_type,byte_size,content,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(documentId,id,document.kind,document.filename,document.mime,document.bytes.byteLength,Buffer.from(document.bytes),created).run();
        if(save&&driver){const versionId=crypto.randomUUID(),companyId=document.kind==='insurance'?recipient:'';await database.prepare('INSERT INTO driver_document_versions(id,driver_id,kind,company_id,filename,mime_type,byte_size,content,valid_until,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(versionId,driver.id,document.kind,companyId,document.filename,document.mime,document.bytes.byteLength,Buffer.from(document.bytes),form.get(`valid_until_${document.kind}`),created).run();await database.prepare('INSERT INTO driver_application_document_versions(application_id,document_id,version_id,consented_at) VALUES(?,?,?,?)').bind(id,documentId,versionId,created).run();}
      }
      for(const requirement of DRIVER_REQUIREMENTS){if(application.documents.some(document=>document.kind===requirement.key))continue;const version=saved.get(requirement.key);if(!version)throw new ApplicationError('Falta un documento vigente.',409);const documentId=crypto.randomUUID();await database.prepare('INSERT INTO driver_application_documents(id,application_id,kind,filename,mime_type,byte_size,content,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(documentId,id,version.kind,version.filename,version.mime_type,version.byte_size,Buffer.from(version.content),created).run();await database.prepare('INSERT INTO driver_application_document_versions(application_id,document_id,version_id,consented_at) VALUES(?,?,?,?)').bind(id,documentId,version.id,created).run();}
      return folio;
    });
    return json({ok:true,reference:tracking},201);
  }catch(error){return json({error:error instanceof ApplicationError?error.message:'No pudimos guardar la solicitud. Tus documentos no se han confirmado; intenta nuevamente.'},error instanceof ApplicationError?error.status:503);}
}
export async function listApplications(services:RecruitmentServices,promotionId='',unassigned=false,filters:{folio?:string;status?:string;company?:string}={}){
  try{
    if(!await services.isAdmin())return json({error:'Acceso restringido.'},403);
    const scope=await services.applicationScope('view');if(!scope)return json({error:'Acceso restringido.'},403);
    if(unassigned&&!scope.root)return json({error:'Acceso restringido.'},403);
    if(promotionId&&!uuidPattern.test(promotionId))return json({error:'Publicación no válida.'},400);
    const folio=filters.folio?.trim().toUpperCase()||'',status=filters.status||'',company=filters.company||'';
    if(folio&&!TRACKING_PATTERN.test(folio)||status&&!APPLICATION_STATUSES.includes(status as ApplicationStatus)||company&&!['freight-master','fm-logistics'].includes(company))return json({error:'Filtro no válido.'},400);
    if(company&&!scope.root&&!scope.companyIds.includes(company))return json({error:'Acceso restringido.'},403);
    let sql='SELECT a.id,a.name,a.email,a.phone,a.company,a.company_id,a.tracking_number,a.status,a.created_at,a.updated_at,p.title_es AS promotion_title FROM driver_applications a LEFT JOIN promotions p ON p.id=a.promotion_id';const values:unknown[]=[];const where:string[]=[];
    where.push(unassigned?'a.company_id IS NULL':'a.company_id IS NOT NULL');
    if(promotionId){where.push('a.promotion_id=?');values.push(promotionId);}if(company){where.push('a.company_id=?');values.push(company);}if(folio){where.push('a.tracking_number=?');values.push(folio);}if(status){where.push('a.status=?');values.push(status);}if(!scope.root){if(!scope.companyIds.length)return json({applications:[],documents:[],history:[],companies:[]});where.push('a.company_id IN ('+scope.companyIds.map(()=>'?').join(',')+')');values.push(...scope.companyIds);}if(where.length)sql+=' WHERE '+where.join(' AND ');sql+=' ORDER BY a.created_at DESC LIMIT 100';
    const applications=await services.database.prepare(sql).bind(...values).all();
    // Binary content is deliberately excluded from list responses.
    const applicationIds=applications.results.map((item)=>String((item as {id:string}).id));const documents=applicationIds.length?await services.database.prepare('SELECT id,application_id,kind,filename,byte_size FROM driver_application_documents WHERE application_id IN ('+applicationIds.map(()=>'?').join(',')+')').bind(...applicationIds).all():{results:[]};
    const history=applicationIds.length?await services.database.prepare('SELECT h.application_id,h.from_status,h.to_status,h.actor_kind,h.created_at,u.name AS actor_name FROM driver_application_status_history h LEFT JOIN admin_users u ON u.id=h.admin_user_id WHERE h.application_id IN ('+applicationIds.map(()=>'?').join(',')+') ORDER BY h.created_at,h.id').bind(...applicationIds).all():{results:[]};
    const reviewScope=await services.applicationScope('review'),downloadScope=await services.applicationScope('download');
    return json({applications:applications.results,documents:documents.results,history:history.results,companies:scope.root?['fm-logistics','freight-master']:scope.companyIds,reviewCompanies:reviewScope?.root?['fm-logistics','freight-master']:reviewScope?.companyIds||[],downloadCompanies:downloadScope?.root?['fm-logistics','freight-master']:downloadScope?.companyIds||[],canReviewUnassigned:scope.root});
  }catch{return json({error:'No se pudieron cargar las postulaciones.'},503);}
}
export async function changeApplicationStatus(request:Request,services:RecruitmentServices){
  if(!services.sameOrigin(request))return json({error:'Acceso restringido.'},403);
  try{
    if(!await services.isAdmin())return json({error:'Acceso restringido.'},403);
    const body=await services.readObject(request,1000);
    if(!body||typeof body.id!=='string'||!uuidPattern.test(body.id)||!APPLICATION_STATUSES.includes(body.status as ApplicationStatus))return json({error:'Estado o solicitud no válidos.'},400);
    if(!await services.canAccessApplication(body.id,'review'))return json({error:'Acceso restringido.'},403);
    const actor=services.actorIdentity?await services.actorIdentity():{kind:'principal' as const,id:null};
    if(!actor)return json({error:'Acceso restringido.'},403);
    const found=await services.transaction(async database=>{
      const current=await database.prepare('SELECT status FROM driver_applications WHERE id=? FOR UPDATE').bind(body.id).first<{status:ApplicationStatus}>();
      if(!current)return false;
      if(current.status!==body.status){
        const changed=new Date().toISOString();
        await database.prepare('UPDATE driver_applications SET status=?,updated_at=? WHERE id=?').bind(body.status,changed,body.id).run();
        await database.prepare('INSERT INTO driver_application_status_history(id,application_id,from_status,to_status,actor_kind,admin_user_id,created_at) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),body.id,current.status,body.status,actor.kind,actor.id,changed).run();
      }
      return true;
    });
    if(!found)return json({error:'Solicitud no encontrada.'},404);
    return json({ok:true});
  }catch{return json({error:'No se pudo actualizar el estado.'},503);}
}
export async function downloadApplicationDocument(applicationId:string,documentId:string,services:RecruitmentServices){
  try{
    if(!await services.isAdmin())return json({error:'Acceso restringido.'},403);
    if(!uuidPattern.test(applicationId)||!uuidPattern.test(documentId))return json({error:'Documento no encontrado.'},404);
    if(!await services.canAccessApplication(applicationId,'download'))return json({error:'Acceso restringido.'},403);
    const document=await services.database.prepare('SELECT filename,mime_type,content FROM driver_application_documents WHERE id=? AND application_id=?').bind(documentId,applicationId).first<{filename:string;mime_type:string;content:Uint8Array}>();
    if(!document)return json({error:'Documento no encontrado.'},404);
    const filename=/^[a-z_]+\.(pdf|png|jpg)$/.test(document.filename)?document.filename:'documento';
    return new Response(new Uint8Array(document.content),{headers:{...privateHeaders,'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename="${filename}"`,'Content-Security-Policy':"default-src 'none'; sandbox",'X-Frame-Options':'DENY'}});
  }catch{return json({error:'No se pudo descargar el documento.'},503);}
}
