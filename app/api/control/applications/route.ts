import {listApplications,changeApplicationStatus} from '@/lib/recruitment';
import {recruitmentServices} from '@/lib/recruitment-services';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request){return listApplications(recruitmentServices,new URL(request.url).searchParams.get('promotion')||'');}
export async function PATCH(request:Request){return changeApplicationStatus(request,recruitmentServices);}
