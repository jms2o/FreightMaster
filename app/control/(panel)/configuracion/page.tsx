import Itineraries from '../../itineraries';
import {principalAdmin} from '@/lib/module-access';
import {notFound} from 'next/navigation';
export default async function Page(){if(!await principalAdmin())notFound();return <Itineraries view="settings"/>;}
