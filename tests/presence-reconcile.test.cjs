const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Rules=require('../presence-rules-core.js'),Tree=require('../christmas-tree-core.js'),Transport=require('../shelly-transport.js');
const credentials={server:'https://shelly-fixture.shelly.cloud',authKey:'TEST-KEY'},payload={id:'deadbeef0011',channel:0,type:'switch',on:true};
function transport(fail=false){let sent=0;const t=Transport.create({live:()=>null,locks:null,interval:0,sleep:async()=>{},fetch:async()=>{sent++;if(fail)throw new TypeError('fixture');return {status:200,text:async()=> '{}'}}});return {t,get sent(){return sent}}}
const home=()=>({emitter:true,checkedAt:Date.now(),people:[{state:'away'},{state:'home'},{state:'unknown'}]});
function ruleFixture(command){let state=false,settings={version:1,enabled:true,rules:[{target:'fake',when:'home',on:true}]},hook=async()=>true;const engine=Rules.create({config:()=>settings,presence:home,devices:()=>[{target:'fake',name:'Teste'}],control:()=>({canControl:true,on:state,command}),authorize:()=>hook()});return {engine,get settings(){return settings},set state(v){state=v},set hook(v){hook=v}}}
test('native silent no-op and pre-send cancellation defer; swallowed failure after send consumes attempt',async()=>{
 const {t}=transport();assert.deepEqual(await t.automationCommand(()=>undefined),{deferred:true});
 assert.deepEqual(await t.automationCommand(()=>t.request(credentials,'light',payload,()=>false).catch(()=>{})),{deferred:true});
 assert.deepEqual(await t.automationCommand(()=>t.request(credentials,'light',payload).then(()=>undefined)),{attempted:true,accepted:true});
 const bad=transport(true);assert.deepEqual(await bad.t.automationCommand(()=>bad.t.request(credentials,'light',payload).catch(()=>{})),{attempted:true,accepted:false});assert.equal(bad.sent,1);
});
test('unsent actions wait and run when available; sent failures are never retried in same period',async()=>{
 for(const fail of [false,true]){const f=transport(fail);let blocked=true;const r=ruleFixture(()=>f.t.automationCommand(()=>blocked?undefined:f.t.request(credentials,'light',payload).catch(()=>{})));await r.engine.run();assert.equal(f.sent,0);blocked=false;await r.engine.run();await r.engine.run();assert.equal(f.sent,1)}
});
test('saving current rules evaluates immediately without a new occupancy transition',async()=>{
 let calls=0;const r=ruleFixture(async()=>{calls++});r.settings.enabled=false;await r.engine.run();r.settings.enabled=true;await r.engine.reconcile();assert.equal(calls,1);await r.engine.run();assert.equal(calls,1);
});
test('save during writer check applies latest condition once and invalidates obsolete work',async()=>{
 let release,calls=0,first=true;const wait=new Promise(r=>release=r),r=ruleFixture(async()=>{calls++});r.hook=async()=>{if(first){first=false;await wait}return true};const running=r.engine.run();r.settings.rules[0].on=false;r.engine.reconcile();release();await running;await new Promise(r=>setImmediate(r));assert.equal(calls,0);
});
test('tree waits for known unsent action and does not retry an uncertain sent action',async()=>{
 let deferred=true,calls=0;const a=Tree.presenceAutomation({enabled:()=>true,presence:home,snapshot:()=>({configured:true,on:false,canControl:true}),dirty:()=>false,command:async()=>{if(deferred)return {deferred:true};calls++;return {attempted:true,accepted:false}}});await a.run();deferred=false;await a.run();await a.run();assert.equal(calls,1);
});
test('actual tree controller rechecks authority, occupancy, edits and binding after authorization',async()=>{
 const source=fs.readFileSync(require.resolve('../christmas-tree.js'),'utf8'),body=source.match(/command:async on=>\{([\s\S]*?)\n \},changed:/)[1];
 for(const condados of [false,true])for(const mode of ['ok','authority','away','disabled','dirty','busy','binding']){
  let calls=0,changed=false;const saved={automaticPresence:true},p=home(),state={canControl:true,on:false};
  const native={consumptionSnapshot:()=>({key:changed?'new':'old'}),automationCommand:async run=>run()};
  const window={CasaShelly:native,CasaCloudRead:native,CasaShellySetup:{activeSnapshot:()=>({server:'fake',christmasTree:{deviceId:changed?'bb':'aa',channel:0}})},CasaPresence:{automationSnapshot:()=>p},CasaHistorySyncAccess:{ensureWriter:async()=>{if(mode==='away')p.people=[{state:'away'},{state:'away'},{state:'away'}];if(mode==='disabled')saved.automaticPresence=false;if(mode==='busy')state.canControl=false;if(mode==='binding')changed=true;return mode!=='authority'}}};
  const api={snapshot:()=>state,dirty:()=>mode==='dirty',command:async()=>{calls++}};
  const command=new Function('window','condados','api','saved','core','return async on=>{'+body+'}')(window,condados,api,saved,Tree);await command(true);assert.equal(calls,mode==='ok'?1:0,condados+':'+mode);
 }
});
