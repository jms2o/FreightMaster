import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {writePromotion} from '../lib/promotion-write.ts';
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE promotions(id TEXT PRIMARY KEY,company_id TEXT,slug TEXT UNIQUE,kind TEXT,template TEXT,title_es TEXT,title_en TEXT,description_es TEXT,description_en TEXT,origin TEXT,destination TEXT,origins_json TEXT,equipment TEXT,cargo TEXT,frequency TEXT,starts_on TEXT,ends_on TEXT,rate_amount REAL,rate_currency TEXT,rate_unit TEXT,dispatch_phone TEXT,dispatch_email TEXT,contact_extra TEXT,accepts_applications INTEGER,status TEXT,featured INTEGER,image_id TEXT,created_at TEXT,updated_at TEXT);
 CREATE TABLE promotion_media(id TEXT PRIMARY KEY,promotion_id TEXT REFERENCES promotions(id),filename TEXT,mime_type TEXT,byte_size INTEGER,content BLOB,created_at TEXT);
 CREATE TABLE promotion_audit(id TEXT PRIMARY KEY,user_id TEXT,company_id TEXT,promotion_id TEXT REFERENCES promotions(id),action TEXT,changes_json TEXT,created_at TEXT);`);
let failAudit=false;
const db={prepare(sql){return {bind(...values){return {run:async()=>{if(failAudit&&sql.includes('INSERT INTO promotion_audit'))throw Error('Fictional audit failure');sqlite.prepare(sql).run(...values);return {success:true}}}}}}};
async function transaction(input){sqlite.exec('BEGIN');try{await writePromotion(db,input);sqlite.exec('COMMIT')}catch(error){sqlite.exec('ROLLBACK');throw error}}
const id=crypto.randomUUID(),firstImage=crypto.randomUUID(),secondImage=crypto.randomUUID(),slug=`fictional-route-${id.replaceAll('-','')}`,now='2026-12-30T00:00:00Z';
function vals(title,imageId){return ['fm-logistics',slug,'dedicated_route','route',title,title,'Fictional description','Fictional description','A','B','[]','','','','','',null,'USD','','','','',0,'draft',0,imageId,now]}
function input(existing,imageId,title){return {id,company:'fm-logistics',existing,vals:vals(title,imageId),uploaded:{id:imageId,mime:'image/png',bytes:Buffer.from([137,80,78,71,13,10,26,10])},now,imageId,userId:null,status:'draft',rate:null,currency:'USD',unit:''}}
await transaction(input(null,firstImage,'Original'));
assert.equal(sqlite.prepare('SELECT title_es FROM promotions WHERE id=?').get(id).title_es,'Original');
assert.equal(sqlite.prepare('SELECT image_id FROM promotions WHERE id=?').get(id).image_id,firstImage);
assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM promotion_media').get().count,1);
const existing={image_id:firstImage,status:'draft',rate_amount:null,rate_currency:'USD',rate_unit:''};
failAudit=true;await assert.rejects(transaction(input(existing,secondImage,'Changed')));failAudit=false;
assert.equal(sqlite.prepare('SELECT title_es FROM promotions WHERE id=?').get(id).title_es,'Original');
assert.equal(sqlite.prepare('SELECT image_id FROM promotions WHERE id=?').get(id).image_id,firstImage);
assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM promotion_media').get().count,1);
await transaction(input(existing,secondImage,'Changed'));
assert.equal(sqlite.prepare('SELECT slug FROM promotions WHERE id=?').get(id).slug,slug);
assert.equal(sqlite.prepare('SELECT image_id FROM promotions WHERE id=?').get(id).image_id,secondImage);
assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM promotion_media').get().count,1);
assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM promotion_audit').get().count,2);
sqlite.close();console.log('PASS: image foreign key ordering, atomic rollback, previous image preservation, permanent slug and audit.');
