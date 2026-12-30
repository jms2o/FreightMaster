import Overview from '../overview';
import {allowedNavigation} from '@/lib/module-access';
export default async function Page(){return <Overview allowedPaths={await allowedNavigation()}/>;}
