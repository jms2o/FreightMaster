import {db,rate,sameOrigin} from '@/lib/access';
import {readObject} from '@/lib/api-input';
import {lookupTracking} from '@/lib/tracking-lookup';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(request:Request){return lookupTracking(request,{database:db(),sameOrigin,allow:rate,readObject});}
