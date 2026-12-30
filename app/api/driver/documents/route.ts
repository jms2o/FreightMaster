import {db} from '@/lib/access';
import {sessionDriver} from '@/lib/driver-data';
import {DRIVER_REQUIREMENTS} from '@/lib/recruitment';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){
 const driver=await sessionDriver(db(),request);
 if(!driver)return Response.json({authenticated:false,documents:[]},{headers:{'Cache-Control':'private,no-store'}});
 const company=new URL(request.url).searchParams.get('company');
 if(company!=='fm-logistics'&&company!=='freight-master')return Response.json({error:'Empresa no válida.'},{status:400});
 const rows=await db().prepare('SELECT kind,company_id,valid_until FROM driver_document_versions WHERE driver_id=? AND valid_until>=UTC_DATE() AND (company_id=? OR company_id=\'\') ORDER BY created_at DESC').bind(driver.id,company).all<{kind:string;company_id:string;valid_until:string}>();
 const documents=DRIVER_REQUIREMENTS.map(requirement=>rows.results.find(row=>row.kind===requirement.key&&row.company_id===(requirement.key==='insurance'?company:''))).filter(Boolean);
 return Response.json({authenticated:true,documents},{headers:{'Cache-Control':'private,no-store'}});
}
