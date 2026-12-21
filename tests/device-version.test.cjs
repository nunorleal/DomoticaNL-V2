const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {version,versionLabel}=require('../device-registry.js');
test('running versions are explicit per installation, never inferred from recency or another device',()=>{
 assert.equal(versionLabel({id:'other',version:'2.290'},'own','2.291'),'v2.290');
 assert.equal(versionLabel({id:'own',version:'2.289'},'own','2.291'),'v2.291');
 assert.equal(versionLabel({id:'old',lastSeen:new Date().toISOString()},'own','2.291'),'Versão não comunicada');
 for(const value of [null,undefined,'','latest','2.291<script>','2.291 extra','9999.1'])assert.equal(version(value),null);
 assert.equal(version('1.375'),'1.375');assert.equal(version('1.2.3'),'1.2.3');
});
let PGlite;try{({PGlite}=require('@electric-sql/pglite'))}catch{}
test('version migration is compatible with old RPC, isolated per house/account and preserves writer',{skip:!PGlite&&'Requires PGlite'},async()=>{
 const db=new PGlite(),owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',key='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${owner}'),('${other}');create function auth.uid() returns uuid language sql as $$select nullif(current_setting('app.uid',true),'')::uuid$$;create table public.casa_energy_history(owner_id uuid,house text,writer_key uuid,writer_expires_at timestamptz,reading_at bigint,snapshot jsonb,primary key(owner_id,house));insert into public.casa_energy_history values('${owner}','t2','${key}',now()+interval '6 minutes',100,'{"history":"preserved"}');`);
 await db.exec(fs.readFileSync(__dirname+'/../device-registry.sql','utf8'));
 await db.exec(`set role authenticated;set app.uid='${owner}'`);
 const beat=async(v,house='t2')=>{const args=[house,id,'Tablet',key,true,''];if(v!==undefined)args.push(v);return(await db.query('select public.casa_device_registry('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args)).rows[0].result};
 assert.equal((await beat()).devices[0].version,undefined);
 await db.exec('reset role');const migration=fs.readFileSync(__dirname+'/../device-registry-version.sql','utf8');await db.exec(migration);await db.exec(migration);await db.exec('set role authenticated');
 assert.equal((await beat()).devices[0].version,null);
 let result=await beat('2.291');assert.equal(result.devices[0].version,'2.291');assert.equal(result.devices[0].emitter,true);assert.equal(result.devices[0].writer_key,undefined);
 assert.equal((await beat()).devices[0].version,'2.291');
 assert.equal((await beat('1.375','duplex')).devices[0].version,'1.375');assert.equal((await beat()).devices[0].version,'2.291');
 await assert.rejects(beat('bad'));assert.equal((await beat()).devices[0].version,'2.291');
 await db.exec(`set app.uid='${other}'`);assert.equal((await beat('2.289')).devices[0].version,'2.289');await db.exec(`set app.uid='${owner}'`);assert.equal((await beat()).devices[0].version,'2.291');
 await assert.rejects(db.query('select * from public.casa_app_devices'));await db.exec(`set app.uid=''`);await assert.rejects(beat('2.291'));await db.exec('reset role');assert.equal((await db.query('select reading_at from casa_energy_history')).rows[0].reading_at,100);await db.close();
});
