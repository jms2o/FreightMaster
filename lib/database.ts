import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export type BoundStatement = {
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{results:T[]}>;
  run(): Promise<{success:boolean}>;
};
export type AppDatabase = {prepare(sql:string):BoundStatement & {bind(...values:unknown[]):BoundStatement}};
type Executor = {execute(sql:string,values?:unknown[]):Promise<[unknown,unknown]>;query(sql:string):Promise<[unknown,unknown]>};
type TransactionConnection = Executor & {beginTransaction():Promise<void>;commit():Promise<void>;rollback():Promise<void>;release():void};
type Pool = Executor & {getConnection():Promise<TransactionConnection>;end():Promise<void>};
let pool:Pool|undefined;
let initialized:Promise<void>|undefined;
export function databaseConfigured(){return ['DB_HOST','DB_USER','DB_PASSWORD','DB_NAME'].every(k=>Boolean(process.env[k]));}
function connection():Pool{
  if(pool)return pool;
  if(!databaseConfigured())throw new Error('Configura la base MySQL en las variables de Hostinger.');
  const require=createRequire(import.meta.url);
  const mysql=require('mysql2/promise') as {createPool(options:Record<string,unknown>):Pool};
  pool=mysql.createPool({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME,waitForConnections:true,connectionLimit:5,queueLimit:50,connectTimeout:10000,charset:'utf8mb4',supportBigNumbers:true,bigNumberStrings:false,multipleStatements:false});
  return pool;
}
async function initialize(){
  if(!initialized){initialized=(async()=>{
    const sql=await readFile(path.join(process.cwd(),'db/mysql.sql'),'utf8');
    for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean))await connection().query(statement);
    // Safe additive migration for databases created before promotion applications were linked.
    for(const [column,type] of [['company_id','VARCHAR(40) NULL'],['promotion_id','CHAR(36) NULL']] as const){
      const [rows]=await connection().execute('SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?',['driver_applications',column]);
      if(!(rows as unknown[]).length)await connection().query(`ALTER TABLE driver_applications ADD COLUMN ${column} ${type}`);
    }
    for(const column of ['can_view_applications','can_review_applications','can_download_documents'] as const){
      const [rows]=await connection().execute('SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?',['admin_company_permissions',column]);
      if(!(rows as unknown[]).length)await connection().query(`ALTER TABLE admin_company_permissions ADD COLUMN ${column} TINYINT NOT NULL DEFAULT 0`);
    }
    for(const [table,column,type] of [['drivers','company_id','VARCHAR(40) NULL'],['quotes','recipient_company_id','VARCHAR(40) NULL']] as const){
      const [rows]=await connection().execute('SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?',[table,column]);
      if(!(rows as unknown[]).length)await connection().query(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
    }
  })().catch(error=>{initialized=undefined;throw error});}
  return initialized;
}
function statement(sql:string,values:unknown[]=[],executor?:Executor):BoundStatement & {bind(...values:unknown[]):BoundStatement}{
  async function execute(){if(!executor)await initialize();return (await (executor||connection()).execute(sql,values))[0];}
  return {bind(...bound){return statement(sql,bound,executor)},async first<T>(){const rows=await execute() as T[];return rows[0]??null},async all<T>(){return {results:await execute() as T[]}},async run(){await execute();return {success:true}}};
}
const database:AppDatabase={prepare:sql=>statement(sql)};
export function getDatabase(){return database;}
export async function closeDatabase(){if(pool)await pool.end();pool=undefined;initialized=undefined;}
export async function databaseTransaction<T>(work:(database:AppDatabase)=>Promise<T>):Promise<T>{
  await initialize();
  const client=await connection().getConnection();
  try{
    await client.beginTransaction();
    const result=await work({prepare:sql=>statement(sql,[],client)});
    await client.commit();return result;
  }catch(error){await client.rollback();throw error;}
  finally{client.release();}
}
