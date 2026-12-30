import {listApplications,changeApplicationStatus} from '@/lib/recruitment';
import {recruitmentServices} from '@/lib/recruitment-services';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request){const query=new URL(request.url).searchParams;return listApplications(recruitmentServices,query.get('promotion')||'',query.get('queue')==='unassigned');}
export async function PATCH(request:Request){return changeApplicationStatus(request,recruitmentServices);}
