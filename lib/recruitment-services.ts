import {createHash} from 'node:crypto';
import {admin,db,rate,sameOrigin} from './access';
import {databaseTransaction} from './database';
import type {RecruitmentServices} from './recruitment';
import {readObject} from './api-input';
import {applicationCompanyScope,promotionAdminActor} from './promotions';
import {canReadApplication} from './application-authorization';
import {sessionDriver} from './driver-data';

export const recruitmentServices:RecruitmentServices={
  database:db(),transaction:databaseTransaction,isAdmin:admin,sameOrigin,readObject,
  driverIdentity:request=>sessionDriver(db(),request),
  applicationScope:applicationCompanyScope,
  actorIdentity:promotionAdminActor,
  async canAccessApplication(id,action){return canReadApplication(db(),await applicationCompanyScope(action),id);},
  async allowSubmission(request){
    const address=request.headers.get('x-real-ip')||request.headers.get('cf-connecting-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'shared';
    const key=createHash('sha256').update(address).digest('hex');
    return await rate('applications:ip:'+key,3)&&await rate('applications:global',10);
  },
};
