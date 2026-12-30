import Itineraries from '../../itineraries';
import {allowedNavigation} from '@/lib/module-access';
import {notFound} from 'next/navigation';
export default async function Page(){if(!(await allowedNavigation()).includes('/control/itinerarios'))notFound();return <Itineraries/>;}
