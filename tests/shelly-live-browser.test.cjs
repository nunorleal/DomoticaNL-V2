const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),C=require('../shelly-live-core.js'),T=require('../shelly-transport.js');
const host='https://shelly-fixture.shelly.cloud',id='deadbeef0011',credentials={server:host,authKey:'FAKE-KEY'};
const flush=async()=>{for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r))};
function system(){let time=100000,on=false;const rows=new Map(),requests=new Map(),receipts=new Map(),subscribers=[];
 function fixture(name,emitter=false,{realtime='normal',partial=false,adaptive=false,active=false,offline=false}={}){const events={},de={},timers=[],calls=[],queries=[],applied=[];let writer=emitter,live,context,focused=false;
  const query=table=>{queries.push(table);const filters={};let wanted=null;const q={select:()=>q,eq:(k,v)=>(filters[k]=v,q),gte:()=>q,limit:()=>q,in:(k,v)=>(wanted=v,q),then:(resolve,reject)=>Promise.resolve({data:[...(table==='casa_shelly_live'?rows:table==='casa_shelly_receipts'?receipts:requests).values()].filter(r=>r.house===filters.house&&(!filters.server||r.server===filters.server)&&(!wanted||wanted.includes(r.device_id))),error:null}).then(resolve,reject)};return q};
  const emit=(table,payload)=>{for(const r of subscribers)if(r.table===table)r.cb(payload)};
  const client={from:query,removeChannel:async channel=>{for(let i=subscribers.length-1;i>=0;i--)if(subscribers[i].channel===channel)subscribers.splice(i,1)},channel:()=>{if(realtime==='throw')throw Error('WebSocket unavailable');const ch={on:(_,filter,cb)=>{subscribers.push({...filter,cb,channel:ch});return ch},subscribe:cb=>{if(realtime==='normal')cb('SUBSCRIBED');return ch}};return ch},rpc:async(fn,args)=>{
   if((fn==='casa_publish_shelly_live'||fn==='casa_publish_shelly_live_economy')){assert.equal(writer,true);for(const r of args.p_rows){const old=rows.get(r.id);if(!old||JSON.stringify(old.device)!==JSON.stringify(r.device))rows.set(r.id,{house:args.p_house,server:args.p_server,device_id:r.id,observed_at:r.at,device:r.device})}const receipt={owner_id:'owner',house:args.p_house,server:args.p_server,observations:args.p_rows.map(r=>({id:r.id,at:r.at,version:rows.get(r.id).observed_at}))};receipts.set(args.p_server,receipt);emit('casa_shelly_receipts',{new:receipt});return {data:'saved',error:null}}
   if(fn==='casa_request_shelly_refresh'){for(const device_id of args.p_ids)requests.set(device_id,{house:args.p_house,server:args.p_server,device_id,requested_at:new Date(time).toISOString()});emit('casa_shelly_refresh');return {data:'requested',error:null}}
   throw Error('Unexpected RPC');
  }};
  const doc={hidden:false,currentScript:{dataset:{house:'t2'}},querySelector:()=>null,addEventListener:(name,f)=>de[name]=f};
  const win={CasaShellyLiveCore:{...C,create:options=>C.create({...options,now:()=>time})},addEventListener:(name,f)=>(events[name]??=[]).push(f),dispatchEvent:e=>{for(const f of events[e.type]||[])f()}};
  const transport=T.create({now:()=>time,interval:0,sleep:async()=>{},locks:null,live:()=>live,fetch:async(url,options)=>{const body=JSON.parse(options.body),path=new URL(url).pathname;calls.push(path);if(path.endsWith('/get'))return {status:200,text:async()=>JSON.stringify(body.ids.map(id=>({id,online:!offline,status:{'switch:0':{output:active||on}}})))};on=body.on;time++;return {status:200,text:async()=> '{}'}}});
  win.CasaShelly={isBusy:()=>false,refreshLive:async ids=>{const r=await transport.request(credentials,'status',{ids:ids??(partial?[id,'deadbeef0022']:[id])});applied.push(r);return r}};
  if(adaptive)win.CasaShelly.liveScope=()=>({server:host,ids:[id],focus:focused?[id]:[],retryAt:0});
  context={window:win,document:doc,Date:class extends Date{static now(){return time}},Event:class{constructor(type){this.type=type}},setInterval:f=>timers.push(f),Map,Set,console};vm.runInNewContext(fs.readFileSync(require.resolve('../shelly-live.js'),'utf8'),context);live=win.CasaShellyLive;
  return {calls,queries,applied,live,doc,focus:v=>focused=v,writer:v=>writer=v,connect:()=>live.connect(client,'owner',{getWriter:()=>({key:name,enabled:writer}),ensureWriter:async()=>writer}),tick:async()=>{for(const t of timers)t();await flush()},command:()=>transport.request(credentials,'light',{id,channel:0,type:'switch',on:true})};
 }
 return {fixture,advance:ms=>time+=ms};
}
test('three browser controllers: one emitter, receivers use Supabase, command is direct and confirmed through emitter',async()=>{
 const s=system(),a=s.fixture('a',true);a.connect();await flush();const b=s.fixture('b'),c=s.fixture('c');b.connect();c.connect();await flush();assert.equal(a.calls.filter(p=>p.endsWith('/get')).length,1);assert.equal(b.calls.length,0);assert.equal(c.calls.length,0);assert.equal(b.applied.at(-1).devices[0].status['switch:0'].output,false);
 await b.command();await flush();assert.equal(b.calls.length,1);assert.ok(b.calls[0].endsWith('/set/switch'));assert.ok(a.calls.filter(p=>p.endsWith('/get')).length>=2);assert.equal(b.applied.at(-1).devices[0].status['switch:0'].output,true);assert.equal(c.applied.at(-1).devices[0].status['switch:0'].output,true);
 a.doc.hidden=true;s.advance(60000);await b.tick();const old=b.applied.at(-1).observations[id];assert.equal(old,100001);assert.equal(b.calls.length,1);assert.equal(c.calls.length,0);
 a.writer(false);a.doc.hidden=false;b.writer(true);s.advance(1000);await b.tick();await a.tick();assert.ok(b.calls.some(p=>p.endsWith('/get')));assert.equal(c.calls.length,0);
 b.live.disconnect();await assert.rejects(b.live.read(credentials,{ids:[id]},()=>true,()=>{throw Error('Must not call Cloud')}),/sessão/);
});

test('receiver loads stored snapshot immediately, without a new emitter reading or Realtime subscription',async()=>{
 for(const realtime of ['silent','throw']){
  const s=system(),a=s.fixture('emitter',true);a.connect();await flush();a.doc.hidden=true;s.advance(60000);
  const b=s.fixture('new receiver',false,{realtime,partial:true});b.connect();assert.deepEqual(b.queries,['casa_shelly_live']);await flush();
  const result=b.applied.at(-1);assert.equal(result.devices[0].id,id);assert.equal(result.observations[id],100000);assert.deepEqual(result.pendingIds,['deadbeef0022']);assert.equal(b.calls.length,0);assert.equal(a.calls.length,1);
  const before=b.queries.length;b.connect();await flush();assert.equal(b.queries.length,before+2);assert.equal(b.calls.length,0);
 }
});

test('adaptive emitter reads active equipment at 10s and serves receiver popup at 5s without receiver Cloud reads',async()=>{
 const s=system(),a=s.fixture('emitter',true,{adaptive:true,active:true});a.connect();await flush();assert.equal(a.calls.length,1);
 s.advance(9000);await a.tick();assert.equal(a.calls.length,1);s.advance(1000);await a.tick();assert.equal(a.calls.length,2);
 const b=s.fixture('receiver',false,{adaptive:true});b.focus(true);b.connect();await flush();s.advance(5000);await b.tick();await a.tick();assert.equal(a.calls.length,3);assert.equal(b.calls.length,0);
 b.focus(false);b.doc.hidden=true;s.advance(8000);await a.tick();assert.equal(a.calls.length,3);s.advance(2000);await a.tick();assert.equal(a.calls.length,4);assert.equal(b.calls.length,0);
});

test('unchanged real observations refresh receiver freshness through receipts without redownloading state',async()=>{const s=system(),a=s.fixture('emitter',true,{adaptive:true});a.connect();await flush();const b=s.fixture('receiver',false,{adaptive:true});b.connect();await flush();const downloads=b.queries.filter(q=>q==='casa_shelly_live').length;s.advance(30000);await a.tick();await flush();assert.equal(b.applied.at(-1).observations[id],130000);assert.equal(b.queries.filter(q=>q==='casa_shelly_live').length,downloads);assert.equal(b.calls.length,0)});

test('receiver reception retains loaded coverage while freshness expires and renews without new downloads',async()=>{
 const s=system(),a=s.fixture('emitter',true,{adaptive:true});a.connect();await flush();
 const b=s.fixture('receiver',false,{adaptive:true});b.connect();await flush();
 assert.equal(a.live.reception(),null);assert.equal(b.live.reception().received,1);assert.equal(b.live.reception().fresh,1);
 a.doc.hidden=true;s.advance(60000);assert.equal(b.live.reception().received,1);assert.equal(b.live.reception().fresh,0);
 a.doc.hidden=false;await a.tick();await flush();assert.equal(b.live.reception().fresh,1);assert.equal(b.calls.length,0);
 b.live.disconnect();assert.equal(b.live.reception(),null);
});

test('receiver distinguishes a reported offline device from old online feedback',async()=>{
 const s=system(),a=s.fixture('emitter',true,{adaptive:true,offline:true});a.connect();await flush();
 const b=s.fixture('receiver',false,{adaptive:true});b.connect();await flush();
 assert.equal(b.live.reception().offline,1);assert.equal(b.live.reception().received,1);assert.equal(b.calls.length,0);
 const t=system(),c=t.fixture('online emitter',true,{adaptive:true});c.connect();await flush();
 const d=t.fixture('online receiver',false,{adaptive:true});d.connect();await flush();c.doc.hidden=true;t.advance(120000);
 assert.equal(d.live.reception().offline,0);assert.equal(d.live.reception().fresh,0);
});
