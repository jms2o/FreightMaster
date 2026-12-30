import Promotions from '../../promotions';
import {allowedNavigation} from '@/lib/module-access';
import {notFound} from 'next/navigation';
export default async function Page(){if(!(await allowedNavigation()).includes('/control/promociones'))notFound();return <Promotions/>;}
