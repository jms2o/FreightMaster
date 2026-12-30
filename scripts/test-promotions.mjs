import assert from 'node:assert/strict';
import {submitApplication} from '../lib/recruitment.ts';

const promotionId='11111111-1111-4111-8111-111111111111';
const statements=[];
const database={prepare(sql){return {bind(...values){return {first:async()=>sql.includes('FROM company_insurance_settings')?{certificate_holder:'FICTIONAL HOLDER',certificate_address:'FICTIONAL ADDRESS',applications_enabled:1}:sql.includes('FROM promotions p')?{id:promotionId,company_id:'fm-logistics',company_name:'FM Logistics Corp',title_es:'Ruta Charleston'}:null,run:async()=>{statements.push({sql,values});return {success:true}},all:async()=>({results:[]})}}}}};
const services={database,transaction:async work=>work(database),isAdmin:async()=>true,sameOrigin:()=>true,allowSubmission:async()=>true,driverIdentity:async()=>null,readObject:async()=>({}),applicationScope:async()=>({root:true,companyIds:[]}),canAccessApplication:async()=>true};
function png(){return new File([new Uint8Array([137,80,78,71,13,10,26,10])],'driver.png',{type:'image/png'});}
const form=new FormData();
form.set('name','Chofer de prueba');form.set('email','driver@example.com');form.set('phone','+1 555 555 5555');form.set('company','Valor manipulado por cliente');form.set('promotion_id',promotionId);form.set('consent','yes');
for(const key of ['w9','authority','insurance','voided_check','cdl','registration'])form.set(key,png());
let response=await submitApplication(new Request('https://example.com/api/applications',{method:'POST',body:form}),services);
assert.equal(response.status,201);
const insert=statements.find(item=>item.sql.includes('INSERT INTO driver_applications'));
assert.ok(insert);assert.equal(insert.values[4],'Valor manipulado por cliente');assert.equal(insert.values[9],'fm-logistics');assert.equal(insert.values[10],promotionId);
const deniedServices={...services,database:{prepare(sql){return {bind(){return {first:async()=>null,run:async()=>({success:true}),all:async()=>({results:[]})}}}}}};
const blocked=await submitApplication(new Request('https://example.com/api/applications',{method:'POST',body:form}),deniedServices);
assert.equal(blocked.status,410);
console.log('promotion application linkage tests passed');
