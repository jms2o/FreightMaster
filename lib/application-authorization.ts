import type {AppDatabase} from './database';
export type ApplicationScope={root:boolean;companyIds:string[]};
export async function canReadApplication(database:AppDatabase,scope:ApplicationScope|null,id:string){
 if(!scope)return false;
 if(scope.root)return true;
 const item=await database.prepare('SELECT company_id FROM driver_applications WHERE id=?').bind(id).first<{company_id:string|null}>();
 // A driver's declared company is never an authorization or routing attribute.
 return Boolean(item?.company_id&&scope.companyIds.includes(item.company_id));
}
