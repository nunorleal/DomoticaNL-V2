const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
let PGlite;try{({PGlite}=require('@electric-sql/pglite'))}catch{}
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',writer='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',newWriter='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',server='https://shelly-fixture.shelly.cloud';
test('PostgreSQL: lease, RLS, house isolation, timestamps and refresh requests',{skip:!PGlite&&'Requires PGlite'},async()=>{
 const db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${owner}'),('${other}');create function auth.uid() returns uuid language sql as $$select nullif(current_setting('app.uid',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;create table public.casa_energy_history(owner_id uuid,house text,writer_key uuid,writer_expires_at timestamptz,reading_at bigint,snapshot jsonb,primary key(owner_id,house));insert into public.casa_energy_history values('${owner}','t2','${writer}',now()+interval '6 minutes',100,'{"history":"preserved"}');`);
 const sql=fs.readFileSync(__dirname+'/../shelly-live.sql','utf8');await db.exec(sql);await db.exec(sql);await db.exec(`set role authenticated;set app.uid='${owner}'`);
 const rows=[{id:'deadbeef0011',at:Date.now(),device:{id:'deadbeef0011',online:true,status:{'switch:0':{output:false}}}}];
 const send=async(key=writer,house='t2',value=rows)=>(await db.query('select public.casa_publish_shelly_live($1,$2,$3,$4) as result',[house,key,server,JSON.stringify(value)])).rows[0].result;
 assert.equal(await send(),'saved');assert.equal((await db.query('select * from casa_shelly_live')).rows.length,1);
 assert.equal(await send(newWriter),'other_writer');assert.equal(await send(writer,'duplex'),'other_writer');
 await send(writer,'t2',[{...rows[0],at:1,device:null}]);assert.equal((await db.query('select device from casa_shelly_live')).rows[0].device.online,true);
 await assert.rejects(db.query("update casa_shelly_live set device=null"));
 assert.equal((await db.query('select public.casa_request_shelly_refresh($1,$2,$3) as result',['t2',server,'["deadbeef0011"]'])).rows[0].result,'requested');
 const requests=(await db.query('select * from casa_shelly_refresh')).rows;assert.equal(requests.length,1);assert.equal(requests[0].device_id,'deadbeef0011');assert.equal(requests[0].command,undefined);
 await db.exec(`set app.uid='${other}'`);assert.equal((await db.query('select * from casa_shelly_live')).rows.length,0);assert.equal((await db.query('select * from casa_shelly_refresh')).rows.length,0);assert.equal(await send(),'other_writer');
 await db.exec(`reset role;update casa_energy_history set writer_key='${newWriter}';set role authenticated;set app.uid='${owner}'`);assert.equal(await send(),'other_writer');assert.equal(await send(newWriter),'saved');
 await assert.rejects(send(newWriter,'t2',[{...rows[0],at:Date.now()+600000}]));await assert.rejects(db.query('select public.casa_request_shelly_refresh($1,$2,$3)',['t2',server,'["invalid"]']));
 await db.exec(`reset role;update casa_energy_history set writer_expires_at=now()-interval '1 second';set role authenticated`);assert.equal(await send(newWriter),'other_writer');
 await db.exec(`set app.uid=''`);await assert.rejects(send(newWriter));await db.exec('reset role');assert.equal((await db.query('select reading_at from casa_energy_history')).rows[0].reading_at,100);await db.close();
});
