import {media} from '@/lib/promotions';
export const runtime='nodejs';
export async function GET(_request:Request,{params}:{params:Promise<{mediaId:string}>}){return media((await params).mediaId);}
