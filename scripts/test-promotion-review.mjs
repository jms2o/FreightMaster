import assert from 'node:assert/strict';
import {normalizeRateDetails,promotionPermissionError} from '../lib/promotion-policy.ts';
import {submitApplication} from '../lib/recruitment.ts';
const draft={can_create:1,can_edit:1,can_publish:0,can_edit_rate:0,can_archive:0};
const old={status:'published',rate_amount:'125.00',rate_currency:'USD',rate_unit:'per trip'};
const same={status:'published',rate_amount:125,rate_currency:'USD',rate_unit:'per trip'};
assert.match(promotionPermissionError(old,same,draft),/publicadas o programadas/);
for(const next of [{...same,rate_amount:null},{...same,rate_currency:'MXN'},{...same,rate_unit:'per mile'}])assert.match(promotionPermissionError(old,next,{...draft,can_publish:1}),/tarifas/);
for(const status of ['draft','paused','scheduled','archived'])assert.ok(promotionPermissionError(old,{...same,status},draft));
assert.equal(promotionPermissionError(old,{...same,status:'archived'},{...draft,can_archive:1,can_publish:1}),null);
assert.equal(promotionPermissionError(old,{...same,status:'paused'},{...draft,can_publish:1}),null);
for(const status of ['published','scheduled'])assert.match(promotionPermissionError({...old,status},same,draft),/publicadas o programadas/);
for(const change of [{title_es:'Edited heading'},{starts_on:'2030-01-01'},{image_id:'new-image-id'},{featured:1}]){
 assert.match(promotionPermissionError(old,{...same,...change},draft),/publicadas o programadas/);
 assert.equal(promotionPermissionError(old,{...same,...change},{...draft,can_publish:1}),null);
}
assert.equal(promotionPermissionError({status:'draft',rate_amount:null,rate_currency:'USD',rate_unit:''},{status:'draft',rate_amount:null,rate_currency:'USD',rate_unit:''},draft),null);
assert.equal(promotionPermissionError(null,{status:'draft',rate_amount:null,rate_currency:'USD',rate_unit:''},draft),null);
assert.deepEqual(normalizeRateDetails(null,'MXN','per mile'),{currency:'USD',unit:''});
assert.deepEqual(normalizeRateDetails(100,'MXN','per mile'),{currency:'MXN',unit:'per mile'});
assert.ok(promotionPermissionError(null,{status:'draft',rate_amount:100,rate_currency:'USD',rate_unit:'per trip'},draft));
const owner='DRIVER-TEST',company='fm-logistics',promotionId=crypto.randomUUID(),saved=[],lookups=[];
const kindList=['w9','authority','insurance','voided_check','cdl','registration'];
const db={prepare(sql){return {bind(...values){return {first:async()=>{
 if(sql.includes('FROM promotions p'))return {id:promotionId,company_id:company};
 if(sql.includes('FROM driver_document_versions')){lookups.push(values);const kind=values[1],scope=values[2];return {id:crypto.randomUUID(),kind,company_id:scope,filename:`${kind}.pdf`,mime_type:'application/pdf',byte_size:14,content:Buffer.from('%PDF-FICTIONAL'),valid_until:'2099-01-01'};}
 if(sql.includes('FROM company_insurance_settings'))return {certificate_holder:'FICTIONAL FM HOLDER',certificate_address:'FICTIONAL FM ADDRESS',applications_enabled:1};
 return null;
 },run:async()=>{saved.push({sql,values});return {success:true}}}}}}};
const services={database:db,transaction:work=>work(db),sameOrigin:()=>true,allowSubmission:async()=>true,driverIdentity:async()=>({id:owner})};
function form(consent=true){const f=new FormData();for(const [k,v] of Object.entries({name:'Fictional Driver',email:'fiction@example.test',phone:'5550000000',company:'Declared Company',promotion_id:promotionId,consent:'yes'}))f.set(k,v);if(consent)f.set('reuse_consent','yes');return f;}
function request(f){return new Request('https://fiction.test/api/applications',{method:'POST',body:f});}
assert.equal((await submitApplication(request(form(false)),services)).status,400);
assert.equal(saved.length,0);
const result=await submitApplication(request(form()),services);assert.equal(result.status,201);
assert.equal(saved.filter(row=>row.sql.includes('INSERT INTO driver_application_documents')).length,6);
assert.equal(saved.filter(row=>row.sql.includes('INSERT INTO driver_application_document_versions')).length,6);
assert.equal(saved.filter(row=>row.sql.includes('INSERT INTO driver_document_versions')).length,0);
assert.deepEqual(saved.find(row=>row.sql.includes('INSERT INTO driver_applications')).values.slice(-3,-1),[company,promotionId]);
assert.equal(saved.find(row=>row.sql.includes('INSERT INTO driver_applications')).values[4],'Declared Company');
assert.ok(lookups.every(values=>values[2]===(values[1]==='insurance'?company:'')));
console.log('PASS: rate and status transition permissions, registered driver reuse consent, company-specific insurance and immutable application snapshots.');
