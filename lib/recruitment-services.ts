import {createHash} from 'node:crypto';
import {admin,db,rate,sameOrigin} from './access';
import {databaseTransaction} from './database';
import type {RecruitmentServices} from './recruitment';
import {readObject} from './api-input';
import {promotionCompanyScope} from './promotions';

export const recruitmentServices:RecruitmentServices={
  database:db(),transaction:databaseTransaction,isAdmin:admin,sameOrigin,readObject,
  applicationScope:promotionCompanyScope,
  async canAccessApplication(id){const scope=await promotionCompanyScope();if(!scope)return false;if(scope.root)return true;if(!scope.companyIds.length)return false;const item=await db().prepare('SELECT company_id FROM driver_applications WHERE id=?').bind(id).first<{company_id:string|null}>();return Boolean(item?.company_id&&scope.companyIds.includes(item.company_id));},
  async allowSubmission(request){
    const address=request.headers.get('x-real-ip')||request.headers.get('cf-connecting-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'shared';
    const key=createHash('sha256').update(address).digest('hex');
    return await rate('applications:ip:'+key,3)&&await rate('applications:global',10);
  },
};
