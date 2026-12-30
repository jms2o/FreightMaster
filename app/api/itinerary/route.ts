import {readObject} from '@/lib/api-input';
import {db,fail,sameOrigin} from '@/lib/access';
import {moduleScope} from '@/lib/module-access';
import {companyAllowed,companiesAllowed} from '@/lib/module-policy';

export async function GET(request:Request){
 const scope=await moduleScope();if(!scope)return fail('Acceso restringido',403);
 const section=new URL(request.url).searchParams.get('section');
 if(section&&!['itineraries','settings'].includes(section))return fail('Sección no válida.');
 if(section==='settings'&&!scope.root)return fail('Acceso restringido',403);
 const companies=companiesAllowed(scope,'itineraries','view');
 if(section!=='settings'&&!companies.length&&!scope.root)return fail('Acceso restringido',403);
 const [stops,settings]=await Promise.all([
  section==='settings'?Promise.resolve({results:[]}):scope.root?db().prepare('SELECT s.*,d.name AS driver_name,d.company_id FROM itinerary_stops s JOIN drivers d ON d.id=s.driver_id ORDER BY s.`date` DESC,s.driver_id,s.`sequence` LIMIT 300').all():db().prepare(`SELECT s.*,d.name AS driver_name,d.company_id FROM itinerary_stops s JOIN drivers d ON d.id=s.driver_id WHERE d.company_id IN (${companies.map(()=>'?').join(',')}) ORDER BY s.\`date\` DESC,s.driver_id,s.\`sequence\` LIMIT 300`).bind(...companies).all(),
  section==='itineraries'||!scope.root?Promise.resolve({results:[]}):db().prepare('SELECT `key`,value FROM company_settings').all(),
 ]);
 return Response.json({stops:stops.results,settings:Object.fromEntries((settings.results as {key:string;value:string}[]).map(item=>[item.key,item.value])),manageCompanies:companiesAllowed(scope,'itineraries','manage'),root:scope.root},{headers:{'Cache-Control':'no-store'}});
}
export async function POST(req:Request){
 if(!sameOrigin(req))return fail('Acceso restringido',403);
 const scope=await moduleScope();if(!scope)return fail('Acceso restringido',403);
 const b=await readObject(req);if(!b)return fail('Solicitud JSON no válida o demasiado grande.');
 if(b.action==='settings'){
  if(!scope.root)return fail('Acceso restringido',403);
  const keys=['address','security',...['address_en','security_en'].filter(key=>Object.hasOwn(b,key))];
  if(keys.some(key=>typeof b[key]!=='string'||(b[key] as string).length>1500))return fail('Máximo 1500 caracteres por respuesta.');
  for(const key of keys){await db().prepare('INSERT INTO company_settings(`key`,value) VALUES(?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)').bind(key,String(b[key]).trim()).run();}
  return Response.json({ok:true});
 }
 if(b.action==='toggle'||b.action==='update'){
  const old=await db().prepare('SELECT d.company_id FROM itinerary_stops s JOIN drivers d ON d.id=s.driver_id WHERE s.id=?').bind(String(b.id||'')).first<{company_id:string|null}>();
  if(!old)return fail('Parada no encontrada.',404);
  if(!companyAllowed(scope,'itineraries','manage',old.company_id))return fail('Acceso restringido',403);
  if(b.action==='toggle'){await db().prepare('UPDATE itinerary_stops SET active=CASE active WHEN 1 THEN 0 ELSE 1 END WHERE id=?').bind(String(b.id)).run();return Response.json({ok:true});}
 }
 const driverId=String(b.driverId||'').trim().toUpperCase(),date=String(b.date||''),operation=String(b.operation||''),sequence=Number(b.sequence),location=String(b.location||'').trim(),plannedTime=String(b.plannedTime||''),reference=String(b.reference||'').trim(),instructions=String(b.instructions||'').trim(),requirements=String(b.requirements||'').trim();
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!['pickup','delivery','drop_and_hook'].includes(operation)||!Number.isInteger(sequence)||sequence<1||sequence>99||location.length<3||location.length>500||reference.length>100||instructions.length>1500||requirements.length>1500||(plannedTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(plannedTime)))return fail('Revisa los datos de la parada.');
 const driver=await db().prepare('SELECT id,company_id FROM drivers WHERE id=?').bind(driverId).first<{id:string;company_id:string|null}>();if(!driver)return fail('Elige un chofer registrado.');
 if(!companyAllowed(scope,'itineraries','manage',driver.company_id))return fail('Acceso restringido',403);
 if(b.action==='update')await db().prepare('UPDATE itinerary_stops SET driver_id=?,`date`=?,`sequence`=?,operation=?,location=?,planned_time=?,reference=?,instructions=?,requirements=? WHERE id=?').bind(driverId,date,sequence,operation,location,plannedTime,reference,instructions,requirements,String(b.id)).run();
 else await db().prepare('INSERT INTO itinerary_stops(id,driver_id,`date`,`sequence`,operation,location,planned_time,reference,instructions,requirements) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),driverId,date,sequence,operation,location,plannedTime,reference,instructions,requirements).run();
 return Response.json({ok:true});
}
