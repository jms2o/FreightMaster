import {promotionDeleteIdentity} from '@/lib/promotions';
import {issueDeleteChallenge} from '@/lib/promotion-deletion';
import {db,rate,sameOrigin} from '@/lib/access';
import {databaseTransaction} from '@/lib/database';
import {readObject} from '@/lib/api-input';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function POST(request:Request){try{return await issueDeleteChallenge(request,{database:db(),transaction:databaseTransaction,identity:promotionDeleteIdentity,sameOrigin,readObject,allowChallenge:rate});}catch{return Response.json({error:'No se pudo generar el PIN. Intenta nuevamente.'},{status:503,headers:{'Cache-Control':'private, no-store'}});}}
