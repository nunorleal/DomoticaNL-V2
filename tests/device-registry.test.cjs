const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
let PGlite;try{({PGlite}=require('@electric-sql/pglite'))}catch{}
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',wa='cccccccc-cccc-4ccc-8ccc-cccccccccccc',wb='dddddddd-dddd-4ddd-8ddd-dddddddddddd',request='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
let db;
test('SQL transfer protocol, owner isolation and retry safety',{skip:!PGlite&&'Instalar PGlite para executar os testes PostgreSQL'},async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${owner}'),('${other}');create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('app.uid',true),'')::uuid $$;create table public.casa_energy_history(owner_id uuid,house text,writer_key uuid,writer_expires_at timestamptz,reading_at bigint,snapshot jsonb,primary key(owner_id,house));insert into public.casa_energy_history values('${owner}','t2','${wa}',now()+interval '6 minutes',100,'{"history":"preserved"}');`);
 await db.exec(fs.readFileSync(__dirname+'/../device-registry.sql','utf8'));
 // Idempotent migration, then exercise only the restricted authenticated role.
 await db.exec(fs.readFileSync(__dirname+'/../device-registry.sql','utf8'));
 await db.exec(`set role authenticated;set app.uid='${owner}';`);
 const beat=async(id,key,ready,house='t2')=>(await db.query('select public.casa_device_registry($1,$2,$3,$4,$5,$6) as result',[house,id,id===a?'Mac':'Samsung',key,ready,ready?'':'Falta chave'])).rows[0].result;
 const ask=async(target=b)=>(await db.query('select public.casa_request_device_writer($1,$2,$3,$4) as result',['t2',a,target,request])).rows[0].result;
 let r=await beat(a,wa,true);assert.equal(r.devices[0].emitter,true);assert.equal(r.devices[0].writer_key,undefined);
 await beat(b,wb,false);assert.equal(await ask(),'pending');
 r=await beat(b,wb,false);assert.equal(r.request.status,'pending');assert.equal(r.devices.find(x=>x.id===a).emitter,true);
 r=await beat(b,wb,true);assert.equal(r.request.status,'accepted');assert.equal(r.devices.find(x=>x.id===b).emitter,true);assert.equal(r.devices.find(x=>x.id===a).emitter,false);
 r=await beat(b,wb,true);assert.equal(r.request.status,'accepted'); // lost response is recoverable
 await db.exec('reset role');let history=(await db.query('select * from casa_energy_history')).rows[0];assert.equal(history.reading_at,100);assert.deepEqual(history.snapshot,{history:'preserved'});assert.equal(history.writer_key,wb);
 await db.exec(`set role authenticated;set app.uid='${other}'`);r=await beat(a,wa,true);assert.equal(r.devices.length,1);assert.equal(r.request,null);await assert.rejects(ask(b));
 await db.exec(`set app.uid='${owner}'`);r=await beat(a,wa,true,'duplex');assert.equal(r.devices.length,1);assert.equal(r.request,null);
 await assert.rejects(db.query('select * from public.casa_app_devices'));await assert.rejects(db.query('select * from public.casa_writer_requests'));
 await ask(a);await db.exec('reset role');await db.exec(`update casa_writer_requests set requested_at=now()-interval '11 minutes'`);await db.exec(`set role authenticated`);r=await beat(a,wa,true);assert.equal(r.request.status,'expired');assert.equal(r.devices.find(x=>x.id===b).emitter,true);
 await ask(a);await db.query('select public.casa_cancel_device_writer($1,$2)',['t2',request]);r=await beat(a,wa,true);assert.equal(r.request.status,'cancelled');
 await ask(a);await db.exec('reset role');await db.query('update casa_energy_history set writer_key=$1',[a]);await db.exec('set role authenticated');r=await beat(a,wa,true);assert.equal(r.request.status,'cancelled');
 await db.exec(`set app.uid=''`);await assert.rejects(beat(a,wa,true));await db.close();
});
test('Activity uses server timestamps and 90-second expiry',()=>{const {active}=require('../device-registry.js');assert.equal(active('2026-12-14T12:00:00Z','2026-12-14T12:01:29Z'),true);assert.equal(active('2026-12-14T12:00:00Z','2026-12-14T12:01:30Z'),false);assert.equal(active('invalid','2026-12-14T12:00:00Z'),false)});
