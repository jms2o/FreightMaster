import Link from 'next/link';
import {ArrowRight,CalendarDays,Container,MapPin,Package,Repeat2,Truck} from 'lucide-react';

export type OpportunityView={id?:string;slug?:string;company_name?:string;company_id?:string;kind?:string;title_es?:string;title_en?:string;description_es?:string;description_en?:string;origin?:string;destination?:string;equipment?:string;cargo?:string;frequency?:string;starts_on?:string;ends_on?:string;rate_amount?:number|string|null;rate_currency?:string;rate_unit?:string;image_id?:string|null};
type Locale='es'|'en';
const kinds:Record<string,[string,string]>={dedicated_route:['Ruta dedicada','Dedicated route'],available_load:['Carga disponible','Available load'],driver_recruitment:['Contratación de choferes','Driver recruitment'],announcement:['Comunicado','Company update'],recurring:['Oportunidad recurrente','Recurring opportunity']};
export function opportunityKind(kind:string|undefined,locale:Locale){return kinds[kind||'']?.[locale==='en'?1:0]|| (locale==='en'?'Opportunity':'Oportunidad');}
export function opportunityDate(value:string|undefined,locale:Locale){if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return '';const date=new Date(value+'T12:00:00Z');return Number.isNaN(date.valueOf())?'':new Intl.DateTimeFormat(locale==='en'?'en-US':'es-US',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(date);}
export function opportunityRate(post:OpportunityView,locale:Locale){
 if(post.rate_amount===null||post.rate_amount===undefined||post.rate_amount==='')return null;
 const amount=Number(post.rate_amount);if(!Number.isFinite(amount))return null;
 const currency=/^[A-Z]{3}$/.test(post.rate_currency||'')?post.rate_currency!:'USD';
 const value=new Intl.NumberFormat(locale==='en'?'en-US':'es-US',{style:'currency',currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(amount);
 const raw=(post.rate_unit||'').trim().toLowerCase();
 const unit:Record<string,[string,string]>={'per trip':['por viaje','per trip'],trip:['por viaje','per trip'],'per load':['por carga','per load'],load:['por carga','per load'],'per mile':['por milla','per mile'],mile:['por milla','per mile'],'per day':['por día','per day'],day:['por día','per day'],'per hour':['por hora','per hour'],hour:['por hora','per hour']};
 return {value,unit:unit[raw]?.[locale==='en'?1:0]||(!raw||/^\d+$/.test(raw)?locale==='en'?'Unit to confirm':'Unidad por confirmar':post.rate_unit)};
}
export function OpportunityMedia({post,previewUrl,className=''}:{post:OpportunityView;previewUrl?:string;className?:string}){
 const src=previewUrl||(post.image_id?`/api/promotions/media/${post.image_id}`:'');
 return <div className={`offer-media ${src?'has-image':'is-graphic'} ${className}`}>
  {src?<img src={src} alt=""/>:<div className="offer-media-graphic" aria-hidden="true"><span className="offer-route-line"/><Truck size={52} strokeWidth={1}/><span>FM / LOGISTICS</span></div>}
  <span className="offer-media-mark" aria-hidden="true">FM</span>
 </div>;
}
export function OpportunityHeadline({post,locale,level='h2'}:{post:OpportunityView;locale:Locale;level?:'h1'|'h2'}){
 const title=locale==='en'?post.title_en||post.title_es:post.title_es||post.title_en;
 const rate=opportunityRate(post,locale);
 return <div className="offer-headline">
  <div className="offer-tags"><span className="offer-company">{post.company_name|| (post.company_id==='fm-logistics'?'FM Logistics Corp':'Freight Master')}</span><span className="offer-kind">{opportunityKind(post.kind,locale)}</span></div>
  {(post.origin||post.destination)&&<p className="offer-route"><MapPin size={16} aria-hidden="true"/>{post.origin&&<span>{post.origin}</span>}{post.origin&&post.destination&&<ArrowRight size={17} aria-hidden="true"/>}{post.destination&&<span>{post.destination}</span>}</p>}
  {level==='h1'?<h1>{title|| (locale==='en'?'Untitled draft':'Borrador sin título')}</h1>:<h2>{title|| (locale==='en'?'Untitled draft':'Borrador sin título')}</h2>}
  {rate&&<div className="offer-rate"><span>{locale==='en'?'Published rate':'Tarifa publicada'}</span><strong>{rate.value}</strong><small>{rate.unit}</small></div>}
 </div>;
}
export function OpportunityCard({post,locale}:{post:OpportunityView;locale:Locale}){
 const href=post.slug?`/oportunidades/${post.slug}`:'#';const description=locale==='en'?post.description_en||post.description_es:post.description_es||post.description_en;
 return <article className="offer-card"><Link href={href} aria-label={`${locale==='en'?'View opportunity':'Ver oportunidad'}: ${locale==='en'?post.title_en||post.title_es:post.title_es||post.title_en}`}><OpportunityMedia post={post}/><div className="offer-card-content"><OpportunityHeadline post={post} locale={locale}/>{description&&<p className="offer-description">{description}</p>}<span className="offer-card-link">{locale==='en'?'Explore opportunity':'Explorar oportunidad'} <ArrowRight size={17} aria-hidden="true"/></span></div></Link></article>;
}
export function OpportunityHero({post,locale,previewUrl,preview=false}:{post:OpportunityView;locale:Locale;previewUrl?:string;preview?:boolean}){
 return <div className="offer-hero"><OpportunityMedia post={post} previewUrl={previewUrl}/><OpportunityHeadline post={post} locale={locale} level={preview?'h2':'h1'}/></div>;
}
export function OpportunityFacts({post,locale}:{post:OpportunityView;locale:Locale}){
 const facts=[
  {label:locale==='en'?'Equipment':'Equipo',value:post.equipment,Icon:Container},
  {label:locale==='en'?'Freight':'Carga',value:post.cargo,Icon:Package},
  {label:locale==='en'?'Frequency':'Frecuencia',value:post.frequency,Icon:Repeat2},
  {label:locale==='en'?'Starts':'Inicio',value:opportunityDate(post.starts_on,locale),Icon:CalendarDays},
  {label:locale==='en'?'Valid until':'Vigencia',value:opportunityDate(post.ends_on,locale),Icon:CalendarDays},
 ].filter(fact=>Boolean(fact.value));
 if(!facts.length)return null;
 return <dl className="offer-facts">{facts.map(({label,value,Icon})=><div key={label}><dt><Icon size={17} aria-hidden="true"/>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
