import {managePromotions} from '@/lib/promotions';
import {promotionDeleteIdentity} from '@/lib/promotions';
import {confirmPromotionDelete} from '@/lib/promotion-deletion';
import {db,rate,sameOrigin} from '@/lib/access';
import {databaseTransaction} from '@/lib/database';
import {readObject} from '@/lib/api-input';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){return managePromotions(request);}
export async function POST(request:Request){return managePromotions(request);}
export async function PATCH(request:Request){return managePromotions(request);}
export async function DELETE(request:Request){try{return await confirmPromotionDelete(request,{database:db(),transaction:databaseTransaction,identity:promotionDeleteIdentity,sameOrigin,readObject,allowChallenge:rate});}catch{return Response.json({error:'No se pudo eliminar la publicación.'},{status:503,headers:{'Cache-Control':'private, no-store'}});}}
