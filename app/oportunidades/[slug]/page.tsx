import {notFound} from 'next/navigation';
import SiteHeader from '@/app/opportunity-site-header';
import {OpportunityDetail} from '@/app/opportunities';
import type {Post} from '@/app/opportunities';
import {getPublicPromotion} from '@/lib/promotions';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{slug:string}>}){const item=await getPublicPromotion((await params).slug);if(!item)notFound();return <><SiteHeader/><main className="opportunity-index"><OpportunityDetail item={item as Post}/></main></>;}
