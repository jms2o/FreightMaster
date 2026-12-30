import {randomUUID} from 'node:crypto';
import type {AppDatabase} from './database';
export type PromotionWrite={id:string;company:string;existing:{image_id:string|null;status:string;rate_amount:number|null;rate_currency:string;rate_unit:string}|null;vals:unknown[];uploaded:{id:string;mime:string;bytes:Buffer}|null;now:string;imageId:string|null;userId:string|null;status:string;rate:number|null;currency:string;unit:string};
export async function writePromotion(transaction:AppDatabase,input:PromotionWrite){
 const {id,company,existing,vals,uploaded,now,imageId,userId,status,rate,currency,unit}=input;

   if(existing)await transaction.prepare('UPDATE promotions SET company_id=?,slug=?,kind=?,template=?,title_es=?,title_en=?,description_es=?,description_en=?,origin=?,destination=?,origins_json=?,equipment=?,cargo=?,frequency=?,starts_on=?,ends_on=?,rate_amount=?,rate_currency=?,rate_unit=?,dispatch_phone=?,dispatch_email=?,contact_extra=?,accepts_applications=?,status=?,featured=?,image_id=?,updated_at=? WHERE id=?').bind(...vals,id).run();
   else await transaction.prepare('INSERT INTO promotions(id,company_id,slug,kind,template,title_es,title_en,description_es,description_en,origin,destination,origins_json,equipment,cargo,frequency,starts_on,ends_on,rate_amount,rate_currency,rate_unit,dispatch_phone,dispatch_email,contact_extra,accepts_applications,status,featured,image_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,...vals.slice(0,25),null,now,now).run();
   if(uploaded){
    await transaction.prepare('INSERT INTO promotion_media(id,promotion_id,filename,mime_type,byte_size,content,created_at) VALUES(?,?,?,?,?,?,?)').bind(uploaded.id,id,`promotion.${uploaded.mime==='image/jpeg'?'jpg':uploaded.mime.split('/')[1]}`,uploaded.mime,uploaded.bytes.length,uploaded.bytes,now).run();
    await transaction.prepare('UPDATE promotions SET image_id=? WHERE id=?').bind(uploaded.id,id).run();
   }
   await transaction.prepare('INSERT INTO promotion_audit(id,user_id,company_id,promotion_id,action,changes_json,created_at) VALUES(?,?,?,?,?,?,?)').bind(randomUUID(),userId,company,id,existing?'updated':'created',JSON.stringify({from:existing?{status:existing.status,rate_amount:existing.rate_amount,rate_currency:existing.rate_currency,rate_unit:existing.rate_unit,image_id:existing.image_id}:null,to:{status,rate_amount:rate,rate_currency:currency,rate_unit:unit,image_id:imageId}}),now).run();
   if(existing?.image_id&&existing.image_id!==imageId)await transaction.prepare('DELETE FROM promotion_media WHERE id=? AND promotion_id=?').bind(existing.image_id,id).run();
}
