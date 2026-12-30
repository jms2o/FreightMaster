import SiteHeader from '@/app/opportunity-site-header';
import {OpportunityCards} from '@/app/opportunities';
export const dynamic='force-dynamic';
export default function Page(){return <><SiteHeader/><main className="opportunity-index"><OpportunityCards limit={100}/></main></>;}
