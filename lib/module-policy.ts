export const COMPANY_IDS=['fm-logistics','freight-master'] as const;
export type ModuleName='drivers'|'itineraries'|'quotes';
export type ModuleGrant={module_name:ModuleName;company_id:string;can_view:number;can_manage:number};
export type ModuleScope={root:boolean;grants:ModuleGrant[]};

export function companyAllowed(scope:ModuleScope|null,module:ModuleName,action:'view'|'manage',company:string|null|undefined){
 if(!scope)return false;
 if(scope.root)return true;
 if(!company)return false; // Older records have no verified recipient; only the principal can review them.
 return scope.grants.some(row=>row.module_name===module&&row.company_id===company&&row[action==='view'?'can_view':'can_manage']===1);
}
export function companiesAllowed(scope:ModuleScope|null,module:ModuleName,action:'view'|'manage'){
 return scope?.root?[...COMPANY_IDS]:scope?.grants.filter(row=>row.module_name===module&&row[action==='view'?'can_view':'can_manage']===1).map(row=>row.company_id)||[];
}
