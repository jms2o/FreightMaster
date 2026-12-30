export type PromotionPermission={can_create:number;can_edit:number;can_publish:number;can_edit_rate:number;can_archive:number};
export type PreviousPromotion={status:string;rate_amount:number|string|null;rate_currency:string;rate_unit:string};
export type RequestedPromotion={status:string;rate_amount:number|null;rate_currency:string;rate_unit:string};
export function normalizeRateDetails(amount:number|null,currency:string,unit:string){return amount===null?{currency:'USD',unit:''}:{currency:currency||'USD',unit};}
export function promotionPermissionError(previous:PreviousPromotion|null,next:RequestedPromotion,permission:PromotionPermission){
 if(!previous){
  if(permission.can_create!==1)return 'No tienes permiso para crear publicaciones.';
  if(next.status==='archived'&&permission.can_archive!==1)return 'No tienes permiso para archivar.';
  if(next.status!=='draft'&&next.status!=='archived'&&permission.can_publish!==1)return 'No tienes permiso para publicar.';
  if((next.rate_amount!==null||next.rate_currency!=='USD'||next.rate_unit!=='')&&permission.can_edit_rate!==1)return 'No tienes permiso para editar tarifas.';
  return null;
 }
 if(permission.can_edit!==1)return 'No tienes permiso para editar publicaciones.';
 if((previous.status==='published'||previous.status==='scheduled')&&permission.can_publish!==1)return 'No tienes permiso para modificar publicaciones publicadas o programadas.';
 if(previous.status!==next.status){
  if(next.status==='archived'){if(permission.can_archive!==1)return 'No tienes permiso para archivar.';}
  else if(permission.can_publish!==1)return 'No tienes permiso para cambiar el estado de publicación.';
 }
 if((previous.rate_amount===null?null:Number(previous.rate_amount))!==next.rate_amount||((previous.rate_amount!==null||next.rate_amount!==null)&&(previous.rate_currency!==next.rate_currency||previous.rate_unit!==next.rate_unit))){
  if(permission.can_edit_rate!==1)return 'No tienes permiso para editar tarifas.';
 }
 return null;
}
