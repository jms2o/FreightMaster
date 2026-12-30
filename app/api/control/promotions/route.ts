import {managePromotions} from '@/lib/promotions';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){return managePromotions(request);}
export async function POST(request:Request){return managePromotions(request);}
export async function PATCH(request:Request){return managePromotions(request);}
