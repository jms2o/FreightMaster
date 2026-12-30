import type {Metadata} from 'next';
import {cookies} from 'next/headers';
import {asLocale,translate} from '@/lib/i18n';
import RecruitmentContent from './recruitment-content';
import {db} from '@/lib/access';
export const dynamic='force-dynamic';
export async function generateMetadata():Promise<Metadata>{const locale=asLocale((await cookies()).get('fm_language')?.value);return {title:translate('Trabaja con nosotros | Freight Master',locale),description:translate('Consulta los requisitos y envía tu solicitud con documentos a Freight Master.',locale)};}
export default async function RecruitmentPage(){
 let insurance=null;
 try{insurance=await db().prepare('SELECT certificate_holder,certificate_address,applications_enabled FROM company_insurance_settings WHERE company_id=?').bind('freight-master').first<{certificate_holder:string;certificate_address:string;applications_enabled:number}>();}catch{}
 return <RecruitmentContent insurance={insurance}/>;
}
