import Quotes from '../../quotes';
import {allowedNavigation} from '@/lib/module-access';
import {notFound} from 'next/navigation';
export default async function Page(){if(!(await allowedNavigation()).includes('/control/cotizaciones'))notFound();return <Quotes/>;}
