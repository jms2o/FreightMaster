import {readObject} from '@/lib/api-input';
import {db,fail,sameOrigin,pinHash} from '@/lib/access';
import {moduleScope} from '@/lib/module-access';
import {companyAllowed,companiesAllowed,COMPANY_IDS} from '@/lib/module-policy';

export async function GET(request:Request){
 const scope=await moduleScope();if(!scope)return fail('Acceso restringido',403);
 const section=new URL(request.url).searchParams.get('section');
 if(section&&!['drivers','quotes'].includes(section))return fail('Sección no válida.');
 const driverCompanies=[...new Set([...companiesAllowed(scope,'drivers','view'),...companiesAllowed(scope,'itineraries','view')])];
 const quoteCompanies=companiesAllowed(scope,'quotes','view');
 if(section==='drivers'&&!driverCompanies.length||section==='quotes'&&!quoteCompanies.length)return fail('Acceso restringido',403);
 const [drivers,quotes]=await Promise.all([
  section==='quotes'||!driverCompanies.length?Promise.resolve({results:[]}):scope.root?db().prepare('SELECT id,name,active,created_at,company_id FROM drivers ORDER BY created_at DESC').all():db().prepare(`SELECT id,name,active,created_at,company_id FROM drivers WHERE company_id IN (${driverCompanies.map(()=>'?').join(',')}) ORDER BY created_at DESC`).bind(...driverCompanies).all(),
  section==='drivers'||!quoteCompanies.length?Promise.resolve({results:[]}):scope.root?db().prepare('SELECT * FROM quotes ORDER BY created_at DESC LIMIT 100').all():db().prepare(`SELECT * FROM quotes WHERE recipient_company_id IN (${quoteCompanies.map(()=>'?').join(',')}) ORDER BY created_at DESC LIMIT 100`).bind(...quoteCompanies).all(),
 ]);
 return Response.json({drivers:drivers.results,quotes:quotes.results,companies:companiesAllowed(scope,'drivers','manage'),root:scope.root},{headers:{'Cache-Control':'no-store'}});
}
export async function POST(req:Request){
 if(!sameOrigin(req))return fail('Acceso restringido',403);
 const scope=await moduleScope();if(!scope)return fail('Acceso restringido',403);
 const b=await readObject(req);if(!b)return fail('Solicitud JSON no válida o demasiado grande.');
 const id=String(b.id||'').trim().toUpperCase();if(!/^[A-Z0-9-]{3,30}$/.test(id))return fail('Usa un ID de 3 a 30 letras, números o guiones.');
 if(b.action==='toggle'){
  const driver=await db().prepare('SELECT company_id FROM drivers WHERE id=?').bind(id).first<{company_id:string|null}>();
  if(!driver)return fail('Chofer no encontrado.',404);
  if(!companyAllowed(scope,'drivers','manage',driver.company_id))return fail('Acceso restringido',403);
  await db().prepare('UPDATE drivers SET active=CASE active WHEN 1 THEN 0 ELSE 1 END WHERE id=?').bind(id).run();return Response.json({ok:true});
 }
 const company=String(b.company_id||(scope.root?'freight-master':''));
 if(!COMPANY_IDS.includes(company as typeof COMPANY_IDS[number]))return fail('Empresa no válida.');
 if(!companyAllowed(scope,'drivers','manage',company))return fail('Acceso restringido',403);
 const name=String(b.name||'').trim(),pin=String(b.pin||'');if(name.length<2||name.length>100||!/^\d{6,12}$/.test(pin))return fail('Escribe un nombre y un PIN de 6 a 12 dígitos.');
 const salt=crypto.randomUUID(),hash=await pinHash(pin,salt);
 try{await db().prepare('INSERT INTO drivers(id,name,salt,pin_hash,created_at,company_id) VALUES(?,?,?,?,?,?)').bind(id,name,salt,hash,new Date().toISOString(),company).run();}catch{return fail('Ese ID ya existe.',409);}
 return Response.json({ok:true});
}
