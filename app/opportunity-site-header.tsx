'use client';
import SiteHeader from './site-header';
export default function OpportunitySiteHeader(){return <SiteHeader onDriverAccess={()=>window.location.assign('/?driver-access=1')}/>;}
