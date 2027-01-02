import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {listApplications,downloadApplicationDocument,changeApplicationStatus,submitApplication} from '../lib/recruitment.ts';
import {canReadApplication} from '../lib/application-authorization.ts';
import {applicationScopeFromGrants} from '../lib/application-authorization.ts';
const grants=[{company_id:'fm-logistics',can_view_applications:0,can_review_applications:0,can_download_documents:0},{company_id:'freight-master',can_view_applications:1,can_review_applications:0,can_download_documents:0}];
assert.deepEqual(applicationScopeFromGrants(false,grants,'view').companyIds,['freight-master']);
assert.deepEqual(applicationScopeFromGrants(false,grants,'review').companyIds,[]);
assert.deepEqual(applicationScopeFromGrants(false,grants,'download').companyIds,[]);
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(`CREATE TABLE promotions(id TEXT PRIMARY KEY,title_es TEXT);
 CREATE TABLE driver_applications(id TEXT PRIMARY KEY,name TEXT,email TEXT,phone TEXT,company TEXT,company_id TEXT,promotion_id TEXT,status TEXT,created_at TEXT,updated_at TEXT,tracking_number TEXT);
 CREATE TABLE driver_application_status_history(id TEXT PRIMARY KEY,application_id TEXT,from_status TEXT,to_status TEXT,actor_kind TEXT,admin_user_id TEXT,created_at TEXT);
 CREATE TABLE admin_users(id TEXT PRIMARY KEY,name TEXT);
 CREATE TABLE driver_application_documents(id TEXT PRIMARY KEY,application_id TEXT,kind TEXT,filename TEXT,mime_type TEXT,byte_size INTEGER,content BLOB);`);
const db={prepare(sql){const call=(values=[])=>({bind:(...v)=>call(v),first:async()=>sqlite.prepare(sql).get(...values)||null,all:async()=>({results:sqlite.prepare(sql).all(...values)}),run:async()=>{sqlite.prepare(sql).run(...values);return {success:true}}});return call();}};
const records=['fm-logistics','freight-master',null].map((company_id,i)=>{
 const id=crypto.randomUUID(),document=crypto.randomUUID(),content=Buffer.from('%PDF-1.7\nFICTIONAL PRIVATE DOCUMENT '+i+'\n%%EOF');
 // Misleading declared names deliberately match the OTHER company or a historical name.
 sqlite.prepare('INSERT INTO driver_applications VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id,'Fictional Driver','fiction@example.test','5550000000',i===0?'Freight Master':'FM Logistics Corp',company_id,null,'new','2026-01-01','2026-01-01',null);
 sqlite.prepare('INSERT INTO driver_application_documents VALUES(?,?,?,?,?,?,?)').run(document,id,'insurance','insurance.pdf','application/pdf',content.length,content);
 return {id,document,content};
});
let scope={root:false,companyIds:['fm-logistics']};
const services={database:db,isAdmin:async()=>true,applicationScope:async()=>scope,canAccessApplication:id=>canReadApplication(db,scope,id),sameOrigin:()=>true,readObject:r=>r.json()};
for(let i=0;i<2;i++){
 scope={root:false,companyIds:[i===0?'fm-logistics':'freight-master']};
 const listing=await (await listApplications(services)).json();
 assert.deepEqual(listing.applications.map(a=>a.id),[records[i].id]);
 assert.deepEqual(listing.documents.map(d=>d.id),[records[i].document]);
 for(let j=0;j<3;j++){
  const response=await downloadApplicationDocument(records[j].id,records[j].document,services);
  assert.equal(response.status,i===j?200:403);
  if(i===j)assert.deepEqual(Buffer.from(await response.arrayBuffer()),records[j].content);
 }
 assert.equal((await downloadApplicationDocument(records[i].id,records[1-i].document,services)).status,404);
 assert.equal((await listApplications(services,'',true)).status,403);
 const mutation=new Request('https://example.test/api/control/applications',{method:'PATCH',body:JSON.stringify({id:records[1-i].id,status:'closed'})});
 assert.equal((await changeApplicationStatus(mutation,services)).status,403);
}
scope={root:false,companyIds:[]};assert.equal((await (await listApplications(services)).json()).applications.length,0);
scope={root:true,companyIds:[]};
assert.equal((await (await listApplications(services)).json()).applications.length,2);
assert.deepEqual((await (await listApplications(services,'',true)).json()).applications.map(a=>a.id),[records[2].id]);
assert.equal((await downloadApplicationDocument(records[2].id,records[2].document,services)).status,200);
// Direct API submissions cannot bypass the official-insurance gate. All values here are fictional.
const promotionId=crypto.randomUUID();let settings=null,writes=0;
const fakeDb={prepare(sql){return {bind(){return {first:async()=>sql.includes('FROM promotions p')?{id:promotionId,company_id:'fm-logistics'}:settings,run:async()=>{writes++;return {success:true}}}}}}};
const submission={...services,database:fakeDb,transaction:work=>work(fakeDb),allowSubmission:async()=>true,driverIdentity:async()=>null};
function request(){const form=new FormData();for(const [k,v] of Object.entries({name:'Fictional Driver',email:'fiction@example.test',phone:'5550000000',company:'Freight Master',promotion_id:promotionId,consent:'yes'}))form.set(k,v);for(const k of ['w9','authority','insurance','voided_check','cdl','registration'])form.set(k,new File(['%PDF-1.7\nFICTIONAL\n%%EOF'],'test.pdf',{type:'application/pdf'}));return new Request('https://example.test/api/applications',{method:'POST',body:form});}
for(const value of [null,{certificate_holder:'',certificate_address:'',applications_enabled:0},{certificate_holder:'FICTIONAL',certificate_address:'',applications_enabled:1},{certificate_holder:'FICTIONAL',certificate_address:'FICTIONAL',applications_enabled:0}]){settings=value;assert.equal((await submitApplication(request(),submission)).status,409);assert.equal(writes,0);}
settings={certificate_holder:'FICTIONAL FM HOLDER',certificate_address:'FICTIONAL FM ADDRESS',applications_enabled:1};assert.equal((await submitApplication(request(),submission)).status,201);
sqlite.close();console.log('PASS: company lists, downloads, mixed document IDs, status mutation, restricted historical queue and official-insurance gate with fictional documents.');
