import {createHash} from 'node:crypto';
import {cookies} from 'next/headers';
import {db} from './access';
import {sessionAdmin} from './admin-security';
import type {AppDatabase} from './database';
import type {ModuleScope,ModuleGrant} from './module-policy';
import {companiesAllowed} from './module-policy';

export async function scopeForToken(database:AppDatabase,token:string|undefined):Promise<ModuleScope|null>{
 if(!await sessionAdmin(database,token))return null;
 const hash=createHash('sha256').update(token!).digest('hex');
 const root=await database.prepare('SELECT token_hash FROM admin_sessions WHERE token_hash=? AND expires_at>?').bind(hash,Date.now()).first();
 if(root)return {root:true,grants:[]};
 const user=await database.prepare('SELECT admin_user_id FROM admin_user_sessions WHERE token_hash=? AND expires_at>?').bind(hash,Date.now()).first<{admin_user_id:string}>();
 if(!user)return null;
 const rows=await database.prepare('SELECT module_name,company_id,can_view,can_manage FROM admin_module_permissions WHERE admin_user_id=?').bind(user.admin_user_id).all<ModuleGrant>();
 return {root:false,grants:rows.results};
}
export async function moduleScope(){return scopeForToken(db(),(await cookies()).get('fm_admin')?.value);}
export async function principalAdmin(){return (await moduleScope())?.root===true;}
export async function allowedNavigation(){
 const scope=await moduleScope();if(!scope)return [];
 if(scope.root)return ['/control','/control/choferes','/control/itinerarios','/control/postulaciones','/control/promociones','/control/cotizaciones','/control/usuarios','/control/configuracion'];
 const paths=['/control'];
 for(const [module,path] of [['drivers','/control/choferes'],['itineraries','/control/itinerarios'],['quotes','/control/cotizaciones']] as const)if(companiesAllowed(scope,module,'view').length)paths.push(path);
 const token=(await cookies()).get('fm_admin')?.value||'';
 const hash=createHash('sha256').update(token).digest('hex');
 const user=await db().prepare('SELECT admin_user_id FROM admin_user_sessions WHERE token_hash=? AND expires_at>?').bind(hash,Date.now()).first<{admin_user_id:string}>();
 if(user){
  const grants=await db().prepare('SELECT can_create,can_edit,can_publish,can_view_applications,can_review_applications FROM admin_company_permissions WHERE admin_user_id=?').bind(user.admin_user_id).all<{can_create:number;can_edit:number;can_publish:number;can_view_applications:number;can_review_applications:number}>();
  if(grants.results.some(row=>row.can_create||row.can_edit||row.can_publish))paths.push('/control/promociones');
  if(grants.results.some(row=>row.can_view_applications||row.can_review_applications))paths.push('/control/postulaciones');
 }
 return paths;
}
