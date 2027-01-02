import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const keys=['HOST','USER','PASSWORD','NAME'];
if(keys.some(key=>!process.env['STAGING_DB_'+key])||process.env.STAGING_CONFIRM!=='fictional-only'){
 console.error('Set STAGING_DB_HOST, STAGING_DB_USER, STAGING_DB_PASSWORD, STAGING_DB_NAME and STAGING_CONFIRM=fictional-only for a disposable staging database.');
 process.exitCode=2;
}else{
 for(const key of keys)process.env['DB_'+key]=process.env['STAGING_DB_'+key];
 if(process.env.STAGING_DB_PORT)process.env.DB_PORT=process.env.STAGING_DB_PORT;
 const {getDatabase,closeDatabase}=await import('../lib/database.ts');
 await getDatabase().prepare('SELECT 1 AS ready').first(); // Apply additive schema and column migrations.
 await closeDatabase();
 await getDatabase().prepare('SELECT 1 AS ready').first(); // Idempotent second migration pass.
 const {newTrackingNumber}=await import('../lib/application-tracking.ts');
 const mysql=await import('mysql2/promise');
 const connection=await mysql.createConnection({host:process.env.STAGING_DB_HOST,port:Number(process.env.STAGING_DB_PORT||3306),user:process.env.STAGING_DB_USER,password:process.env.STAGING_DB_PASSWORD,database:process.env.STAGING_DB_NAME,multipleStatements:false});
 const id=()=>randomUUID(),tag=randomUUID().slice(0,12),driverIds=[`STG-${tag}-1`,`STG-${tag}-2`],promotionId=id(),mediaId=id(),auditId=id(),slug='staging-fiction-'+tag;
 try{
  const [columns]=await connection.execute("SELECT TABLE_NAME,COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND ((TABLE_NAME='drivers' AND COLUMN_NAME='company_id') OR (TABLE_NAME='quotes' AND COLUMN_NAME='recipient_company_id') OR (TABLE_NAME='admin_module_permissions' AND COLUMN_NAME='can_manage') OR (TABLE_NAME='promotions' AND COLUMN_NAME IN ('deleted_at','deleted_by')) OR (TABLE_NAME='driver_applications' AND COLUMN_NAME='tracking_number'))");
  assert.equal(columns.length,6,'Missing an additive migration column or permission table');
  await connection.beginTransaction();
  try{
   for(const [index,company] of ['fm-logistics','freight-master'].entries()){
    await connection.execute('INSERT INTO drivers(id,name,salt,pin_hash,active,created_at,company_id) VALUES(?,?,?,?,1,UTC_TIMESTAMP(),?)',[driverIds[index],'FICTIONAL STAGING DRIVER','fictional','fictional',company]);
    await connection.execute('INSERT INTO quotes(id,company,contact,origin,destination,cargo,created_at,recipient_company_id) VALUES(?,?,?,?,?,?,UTC_TIMESTAMP(),?)',[id(),'FICTIONAL STAGING CUSTOMER','fake@example.test','Origin','Destination','Fictional cargo',company]);
    const applicationId=id(),documentId=id(),pdf=Buffer.from('%PDF-1.4\nFICTIONAL\n');
    await connection.execute('INSERT INTO driver_applications(id,name,email,phone,company,status,consented_at,created_at,updated_at,company_id,promotion_id) VALUES(?,?,?,?,?,\'new\',UTC_TIMESTAMP(),UTC_TIMESTAMP(),UTC_TIMESTAMP(),?,NULL)',[applicationId,'FICTIONAL STAGING DRIVER','fake@example.test','5550000000','Declared fictional company',company]);
    await connection.execute('INSERT INTO driver_application_documents(id,application_id,kind,filename,mime_type,byte_size,content,created_at) VALUES(?,?,?,?,?,?,?,UTC_TIMESTAMP())',[documentId,applicationId,'w9','FICTIONAL.pdf','application/pdf',pdf.length,pdf]);
    const [own]=await connection.execute('SELECT d.id FROM driver_application_documents d JOIN driver_applications a ON a.id=d.application_id WHERE d.id=? AND a.company_id=?',[documentId,company]);
    const [cross]=await connection.execute('SELECT d.id FROM driver_application_documents d JOIN driver_applications a ON a.id=d.application_id WHERE d.id=? AND a.company_id=?',[documentId,index===0?'freight-master':'fm-logistics']);
    assert.equal(own.length,1);assert.equal(cross.length,0);
   }
   const legacyId=id(),legacyPdf=Buffer.from('%PDF-1.4\nFICTIONAL LEGACY\n');
   await connection.execute('INSERT INTO driver_applications(id,name,email,phone,company,status,consented_at,created_at,updated_at,company_id,promotion_id) VALUES(?,?,?,?,?,\'new\',UTC_TIMESTAMP(),UTC_TIMESTAMP(),UTC_TIMESTAMP(),NULL,NULL)',[legacyId,'FICTIONAL LEGACY DRIVER','legacy@example.test','5550000000','Unverified declared company']);
   await connection.execute('INSERT INTO driver_application_documents(id,application_id,kind,filename,mime_type,byte_size,content,created_at) VALUES(?,?,?,?,?,?,?,UTC_TIMESTAMP())',[id(),legacyId,'w9','FICTIONAL-LEGACY.pdf','application/pdf',legacyPdf.length,legacyPdf]);
   const [legacyQueue]=await connection.execute('SELECT id FROM driver_applications WHERE id=? AND company_id IS NULL',[legacyId]);
   const [scopedLegacy]=await connection.execute('SELECT id FROM driver_applications WHERE id=? AND company_id IN (?,?)',[legacyId,'fm-logistics','freight-master']);
   assert.equal(legacyQueue.length,1);assert.equal(scopedLegacy.length,0);
   const [fm]=await connection.execute('SELECT id FROM drivers WHERE id IN (?,?) AND company_id=?', [...driverIds,'fm-logistics']);assert.deepEqual(fm.map(row=>row.id),[driverIds[0]]);
   await connection.execute('INSERT INTO promotions(id,company_id,slug,kind,template,title_es,title_en,description_es,description_en,origins_json,contact_extra,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,\'draft\',UTC_TIMESTAMP(),UTC_TIMESTAMP())',[promotionId,'fm-logistics',slug,'dedicated_route','route','FICTIONAL STAGING','FICTIONAL STAGING','','','[]','']);
   const image=Buffer.from([137,80,78,71,13,10,26,10]);
   await connection.execute('INSERT INTO promotion_media(id,promotion_id,filename,mime_type,byte_size,content,created_at) VALUES(?,?,?,?,?,?,UTC_TIMESTAMP())',[mediaId,promotionId,'FICTIONAL.png','image/png',image.length,image]);
   await connection.execute('UPDATE promotions SET image_id=? WHERE id=?',[mediaId,promotionId]);
   await connection.execute('INSERT INTO promotion_audit(id,user_id,company_id,promotion_id,action,changes_json,created_at) VALUES(?,NULL,?,?,\'created\',\'{}\',UTC_TIMESTAMP())',[auditId,'fm-logistics',promotionId]);
   const trackedApplication=id(),tracking=newTrackingNumber('fm-logistics','2026-12-30');
   await connection.execute('INSERT INTO driver_applications(id,name,email,phone,company,status,consented_at,created_at,updated_at,company_id,promotion_id,tracking_number) VALUES(?,?,?,?,?,\'new\',UTC_TIMESTAMP(),UTC_TIMESTAMP(),UTC_TIMESTAMP(),?,?,?)',[trackedApplication,'FICTIONAL TRACKED DRIVER','tracked@example.test','5550000000','Unrelated declared company','fm-logistics',promotionId,tracking]);
   await connection.execute('INSERT INTO driver_application_status_history(id,application_id,from_status,to_status,actor_kind,admin_user_id,created_at) VALUES(?,?,NULL,\'new\',\'system\',NULL,UTC_TIMESTAMP())',[id(),trackedApplication]);
   const [tracked]=await connection.execute('SELECT tracking_number,company_id,promotion_id FROM driver_applications WHERE id=?',[trackedApplication]);assert.equal(tracked[0].tracking_number,tracking);assert.equal(tracked[0].company_id,'fm-logistics');
   const [otherApplication]=await connection.execute('SELECT id FROM driver_applications WHERE id<>? LIMIT 1',[trackedApplication]);
   let duplicateDenied=false;try{await connection.execute('UPDATE driver_applications SET tracking_number=? WHERE id=?',[tracking,otherApplication[0].id]);}catch(error){duplicateDenied=error?.code==='ER_DUP_ENTRY';}assert.equal(duplicateDenied,true,'Tracking UNIQUE key did not reject duplicate');
   await connection.execute('UPDATE promotions SET deleted_at=UTC_TIMESTAMP(),deleted_by=NULL WHERE id=?',[promotionId]);
   const [retained]=await connection.execute('SELECT a.id FROM driver_applications a JOIN promotions p ON p.id=a.promotion_id WHERE p.id=? AND p.deleted_at IS NOT NULL',[promotionId]);assert.equal(retained.length,1,'Soft deletion lost an application');
   const [joined]=await connection.execute('SELECT p.slug,m.id AS media_id FROM promotions p JOIN promotion_media m ON m.id=p.image_id AND m.promotion_id=p.id WHERE p.id=?',[promotionId]);assert.equal(joined[0]?.slug,slug);assert.equal(joined[0]?.media_id,mediaId);
   let orphanDenied=false;try{await connection.execute('INSERT INTO promotion_media(id,promotion_id,filename,mime_type,byte_size,content,created_at) VALUES(?,?,?,?,?,?,UTC_TIMESTAMP())',[id(),id(),'FICTIONAL.png','image/png',image.length,image]);}catch(error){orphanDenied=error?.code==='ER_NO_REFERENCED_ROW_2';}assert.equal(orphanDenied,true,'Promotion media FK did not reject orphan image');
  }finally{await connection.rollback();}
  const [left]=await connection.execute('SELECT id FROM promotions WHERE id=?',[promotionId]);assert.equal(left.length,0,'Rollback left a fictional promotion');
  const [driverLeft]=await connection.execute('SELECT id FROM drivers WHERE id IN (?,?)',driverIds);assert.equal(driverLeft.length,0,'Rollback left fictional drivers');
  console.log('PASS: MySQL staging idempotent additive migration, fictional company isolation, document ownership, image FK, unique tracking, soft deletion with retained application, audit and rollback.');
 }finally{await connection.end();await closeDatabase();}
}
