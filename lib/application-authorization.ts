import type {AppDatabase} from './database';
export type ApplicationScope={root:boolean;companyIds:string[]};
export type ApplicationGrants={company_id:string;can_view_applications:number;can_review_applications:number;can_download_documents:number};
export function applicationScopeFromGrants(root:boolean,rows:ApplicationGrants[],action:'view'|'review'|'download'):ApplicationScope{
 const key={view:'can_view_applications',review:'can_review_applications',download:'can_download_documents'}[action] as keyof ApplicationGrants;
 return {root,companyIds:rows.filter(row=>row[key]===1).map(row=>row.company_id)};
}
export async function canReadApplication(database:AppDatabase,scope:ApplicationScope|null,id:string){
 if(!scope)return false;
 if(scope.root)return true;
 const item=await database.prepare('SELECT company_id FROM driver_applications WHERE id=?').bind(id).first<{company_id:string|null}>();
 // A driver's declared company is never an authorization or routing attribute.
 return Boolean(item?.company_id&&scope.companyIds.includes(item.company_id));
}
