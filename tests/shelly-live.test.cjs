const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../shelly-live-core.js'),T=require('../shelly-transport.js');
const host='https://shelly-fixture.shelly.cloud',auth={server:host,authKey:'FAKE-SECRET'},id='deadbeef0011',at=100000;
const raw=(on=false)=>({id,online:1,status:{'switch:0':{output:on,apower:30,aenergy:{total:321},auth_key:'SECRET',has_timer:true,timer_remaining:60},emeters:[{power:123,reactive:4,total:2000}],wifi_sta:{ssid:'PRIVATE'},sys:{unixtime:100,mac:'PRIVATE'},errors:[],overtemperature:false},auth_key:'SECRET'});
function fixture(){let active=false,ctx={owner:'owner',writer:()=>active},checked=true,cloud=0,published=[],notified=[],cache=new Map([[host+'|'+id,{id,at,device:C.device(raw(),id)}]]);const bridge=C.create({context:()=>ctx,verify:async()=>checked,pull:async()=>cache,publish:async(c,server,rows)=>published.push({server,rows}),notify:async(c,server,ids)=>notified.push({server,ids}),now:()=>at});return {bridge,get ctx(){return ctx},setContext:v=>ctx=v,writer:v=>active=v,verify:v=>checked=v,published,notified,cache,direct:async guard=>{assert.ok(guard());cloud++;return {devices:[raw()]}},cloud:()=>cloud}}
test('receiver reads only shared observations; repeated reads never restore freshness',async()=>{const f=fixture();for(let i=0;i<3;i++){const r=await f.bridge.read(auth,{ids:[id]},()=>true,f.direct);assert.equal(r.observations[id],at);assert.equal(r.devices[0].status['switch:0'].output,false)}assert.equal(f.cloud(),0);assert.equal(f.published.length,0)});
test('no session, absent data or Supabase error never falls back to Cloud',async()=>{const f=fixture();f.cache.clear();const result=await f.bridge.read(auth,{ids:[id]},()=>true,f.direct);assert.deepEqual(result.devices,[]);assert.deepEqual(result.observations,{});assert.deepEqual(result.pendingIds,[id]);f.setContext(null);await assert.rejects(f.bridge.read(auth,{ids:[id]},()=>true,f.direct),/sessão/);assert.equal(f.cloud(),0)});
test('only a verified emitter reads and publishes sanitized observations, including missing IDs',async()=>{const f=fixture();f.writer(true);await f.bridge.read(auth,{ids:[id,'deadbeef0022']},()=>true,f.direct);assert.equal(f.cloud(),1);assert.equal(f.published[0].rows.length,2);assert.equal(f.published[0].rows[1].device,null);assert.equal(JSON.stringify(f.published).includes('SECRET'),false);assert.equal(JSON.stringify(f.published).includes('PRIVATE'),false);f.verify(false);await assert.rejects(f.bridge.read(auth,{ids:[id]},()=>true,f.direct),/confirmar/);assert.equal(f.cloud(),1)});
test('owner change during download cannot publish or reuse data across accounts',async()=>{const f=fixture();f.writer(true);await assert.rejects(f.bridge.read(auth,{ids:[id]},()=>true,async()=>{f.setContext({owner:'other',writer:()=>true});return {devices:[raw()]}}),/mudou/);assert.equal(f.published.length,0)});
test('receiver command goes straight to Cloud once, then requests only a fresh observation',async()=>{const f=fixture(),calls=[];const transport=T.create({live:()=>f.bridge,interval:0,sleep:async()=>{},locks:null,fetch:async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return {status:200,text:async()=> '{}'}}});await transport.request(auth,'light',{id,channel:0,type:'switch',on:true});assert.equal(calls.length,1);assert.equal(new URL(calls[0].url).pathname,'/v2/devices/api/set/switch');assert.deepEqual(f.notified,[{server:host,ids:[id]}]);await transport.request(auth,'status',{ids:[id]});assert.equal(calls.length,1)});
test('failed commands are never repeated or notified as accepted',async()=>{const f=fixture();let sent=0;const transport=T.create({live:()=>f.bridge,interval:0,sleep:async()=>{},locks:null,fetch:async()=>{sent++;return {status:500,text:async()=> '{}'}}});await assert.rejects(transport.request(auth,'light',{id,channel:0,type:'switch',on:true}));assert.equal(sent,1);assert.equal(f.notified.length,0)});
test('sanitizer retains validity, protection flags, energy, timers and sensor fields',()=>{const d=C.device({...raw(),error:true,status:{...raw().status,overtemperature:true,'bthomesensor:2':{value:1,is_valid:true,last_updated_ts:9},'devicepower:0':{battery:{percent:0}},'cover:0':{current_pos:0,positioning:true,state:'stop'}}},id);assert.equal(d.error,true);assert.equal(d.status.overtemperature,true);assert.equal(d.status.emeters[0].reactive,4);assert.equal(d.status['switch:0'].aenergy.total,321);assert.equal(d.status['devicepower:0'].battery.percent,0);assert.equal(d.status.sys.unixtime,100);assert.equal(d.status['bthomesensor:2'].last_updated_ts,9);assert.equal(d.status.wifi_sta,undefined)});
test('old, offline and missing observations preserve timestamp and uncertainty',async()=>{const f=fixture();f.cache.set(host+'|'+id,{id,at:1,device:C.device({...raw(),online:false},id)});let r=await f.bridge.read(auth,{ids:[id]},()=>true,f.direct);assert.equal(r.observations[id],1);assert.equal(r.devices[0].online,false);f.cache.set(host+'|'+id,{id,at:2,device:null});r=await f.bridge.read(auth,{ids:[id]},()=>true,f.direct);assert.equal(r.devices.length,0);assert.equal(r.observations[id],2)});
test('shared row validates IDs, matching device, timestamp and server origin',()=>{assert.throws(()=>C.validate({device_id:id,observed_at:Infinity,device:raw()}));assert.throws(()=>C.validate({device_id:id,observed_at:at,device:{...raw(),id:'deadbeef0022'}}));assert.throws(()=>C.server(host+'/?auth_key=SECRET'));assert.equal(C.validate({device_id:id,observed_at:at,device:raw()},at).at,at)});
test('direct feedback is bounded to the commanded ID, five reads and thirty seconds; routine reads stay shared',async()=>{
 let clock=at,reads=0,pulls=0;const ctx={owner:'owner',writer:()=>false},cache=new Map([[host+'|'+id,{id,at,device:C.device(raw(false),id)}], [host+'|deadbeef0022',{id:'deadbeef0022',at,device:null}]]);
 const bridge=C.create({context:()=>ctx,verify:async()=>false,now:()=>clock,pull:async()=>{pulls++;return cache},publish:async()=>{throw Error('Receiver must not publish')},notify:async()=>{}});
 bridge.commandAccepted(auth,{id});clock++;
 const direct=async(guard,ids)=>{assert.ok(guard());assert.deepEqual(ids,[id]);reads++;return {devices:[raw(true)]}};
 await bridge.read(auth,{ids:[id]},()=>true,direct);assert.equal(reads,0);
 let result=await bridge.read(auth,{ids:[id],feedback:true},()=>true,direct);assert.equal(result.devices[0].status['switch:0'].output,true);assert.equal(pulls,1);
 result=await bridge.read(auth,{ids:[id]},()=>true,direct);assert.equal(result.devices[0].status['switch:0'].output,true);assert.equal(reads,1); // old shared row cannot undo direct confirmation
 await bridge.read(auth,{ids:[id,'deadbeef0022'],feedback:true},()=>true,direct);assert.equal(reads,2);
 for(let i=0;i<5;i++)await bridge.read(auth,{ids:[id],feedback:true},()=>true,direct);assert.equal(reads,5);
 bridge.commandAccepted(auth,{id});clock+=30001;await bridge.read(auth,{ids:[id],feedback:true},()=>true,direct);assert.equal(reads,5);
});
test('post-command direct feedback works without waiting for Supabase; notifications never relay commands',async()=>{
 const ctx={owner:'owner',writer:()=>false};let pulls=0,notified;
 const bridge=C.create({context:()=>ctx,verify:async()=>false,now:()=>at,pull:async()=>{pulls++;throw Error('Supabase offline')},publish:async()=>{},notify:async(c,server,ids)=>notified=ids});
 bridge.commandAccepted(auth,{id,on:true});const result=await bridge.read(auth,{ids:[id],feedback:true},()=>true,async guard=>{assert.ok(guard());return {devices:[raw(true)]}});
 assert.equal(result.devices[0].status['switch:0'].output,true);assert.equal(pulls,0);assert.deepEqual(notified,[id]);
});

test('shared H&T, numeric Gen1 channels, BTHome contacts and EM readings survive real normalizers',()=>{
 const E=require('../energy-core.js'),d=C.device({...raw(),status:{...raw().status,relays:{0:{ison:true}},'bthomesensor:2':{obj_id:45,value:1,is_valid:true}}},id);
 const em=E.status(d,{channel:0});assert.equal(em.powerKW,.123);assert.equal(em.reactiveKVAR,.004);
 assert.equal(d.status.relays[0].ison,true);
 const fs=require('node:fs');const cond=fs.existsSync(__dirname+'/../contact-core.js'),D=require(cond?'../contact-core.js':'../door-core.js');assert.equal(D.status(d,cond?{source:'bthome',channel:2}:{source:'bthome',component:2}).open,true);
});

test('partial shared snapshot delivers known appliances even when another device has never been published',async()=>{
 const f=fixture(),result=await f.bridge.read(auth,{ids:[id,'deadbeef0022']},()=>true,f.direct);
 assert.equal(result.devices.length,1);assert.equal(result.devices[0].id,id);assert.equal(result.observations[id],at);assert.equal(result.observations.deadbeef0022,undefined);assert.deepEqual(result.pendingIds,['deadbeef0022']);assert.equal(f.cloud(),0);
});

test('explicit command preparation permits just one direct read of the selected device, never fleet polling',async()=>{
 const f=fixture();f.bridge.prepareCommand(auth,{id});await f.bridge.read(auth,{ids:[id]},()=>true,f.direct);assert.equal(f.cloud(),0);
 await f.bridge.read(auth,{ids:[id],feedback:true},()=>true,f.direct);assert.equal(f.cloud(),1);await f.bridge.read(auth,{ids:[id],feedback:true},()=>true,f.direct);assert.equal(f.cloud(),1);
 f.bridge.commandAccepted(auth,{id});await f.bridge.read(auth,{ids:[id],feedback:true},()=>true,f.direct);assert.equal(f.cloud(),2);
});
