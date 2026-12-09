const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../presence-rules-core.js'),B=require('../backup-core.js');
const target='FAKE-LIGHT';
function fixture(){
 let time=100000,p={emitter:true,checkedAt:time,people:[{state:'away'},{state:'away'},{state:'away'}]},settings={version:1,enabled:true,rules:[{target,when:'away',on:false},{target,when:'home',on:true}]},state={configured:true,on:true,canControl:true},busy=false,authority=true,authorizeHook=()=>{},fail=false;
 const calls=[],entry={target,name:'Luz de teste'};
 const engine=C.create({config:()=>settings,presence:()=>p,now:()=>time,devices:()=>[entry],busy:()=>busy,control:()=>({...state,command:async on=>{calls.push(on);if(fail)throw Error('fake');state.on=on}}),authorize:async()=>{authorizeHook();return authority}});
 return {engine,calls,state,p,get settings(){return settings},set settings(v){settings=v},set time(v){time=v},set busy(v){busy=v},set authority(v){authority=v},set authorizeHook(v){authorizeHook=v},set fail(v){fail=v}};
}
test('rules validate explicit choices, reject malformed or duplicate actions and default to disabled',()=>{
 assert.equal(C.empty().enabled,false);const f=fixture();assert.deepEqual(C.validate(f.settings),f.settings);
 for(const v of [null,{}, {...f.settings,enabled:1},{...f.settings,extra:true},{...f.settings,rules:[...f.settings.rules,f.settings.rules[0]]},{...f.settings,rules:[{target,when:'unknown',on:false}]},{...f.settings,rules:[{target,when:'away',on:'off'}]}])assert.throws(()=>C.validate(v));
});
test('only fresh confirmed occupancy from the emitter can trigger actions',()=>{
 const p=fixture().p;assert.equal(C.occupancy(p,100000),'away');p.people[1].state='unknown';assert.equal(C.occupancy(p,100000),null);p.people[1].state='home';assert.equal(C.occupancy(p,100000),'home');
 for(const patch of [{emitter:false},{checkedAt:100001},{checkedAt:-80001},{people:[]}])assert.equal(C.occupancy({...p,...patch},100000),null);
});
test('leaving and returning act once per transition; manual changes and unknown gaps do not repeat actions',async()=>{
 const f=fixture();await f.engine.run();assert.deepEqual(f.calls,[false]);f.state.on=true;await f.engine.run();assert.deepEqual(f.calls,[false]);
 f.p.people[0].state='unknown';await f.engine.run();f.p.people[0].state='away';await f.engine.run();assert.deepEqual(f.calls,[false]);
 f.state.on=false;f.p.people[0].state='home';await f.engine.run();assert.deepEqual(f.calls,[false,true]);
 f.p.people[0].state='away';await f.engine.run();assert.deepEqual(f.calls,[false,true,false]);
});
test('disabled, receiving, busy, pending or invalid Shelly state sends no commands',async()=>{
 for(const mode of ['disabled','receiver','busy','pending','unknown','unready','noAuthority']){const f=fixture();if(mode==='disabled')f.settings.enabled=false;if(mode==='receiver')f.p.emitter=false;if(mode==='busy')f.busy=true;if(mode==='pending')f.state.pending=true;if(mode==='unknown')f.state.on=null;if(mode==='unready')f.state.canControl=false;if(mode==='noAuthority')f.authority=false;await f.engine.run();assert.deepEqual(f.calls,[],mode)}
});
test('occupancy, binding and settings are revalidated after writer authorization',async()=>{
 for(const mode of ['home','disabled','rebound','stale']){const f=fixture();f.authorizeHook=()=>{if(mode==='home')f.p.people[0].state='home';if(mode==='disabled')f.settings.enabled=false;if(mode==='rebound')f.settings.rules[0].target='NEW-BINDING';if(mode==='stale')f.time=280001};await f.engine.run();assert.deepEqual(f.calls,[],mode)}
});
test('a rejected command is not retried automatically, but a new occupancy period can act again',async()=>{
 const f=fixture();f.fail=true;await f.engine.run();await f.engine.run();assert.deepEqual(f.calls,[false]);f.fail=false;f.p.people[0].state='home';await f.engine.run();f.p.people[0].state='away';await f.engine.run();assert.deepEqual(f.calls,[false,false]);
});
test('rules remain bound to the original target and never substitute another device',async()=>{
 const f=fixture();f.settings.rules=[{target:'OTHER-ACCOUNT-OR-CHANNEL',when:'away',on:false}];await f.engine.run();assert.deepEqual(f.calls,[]);
});
test('presence rules roundtrip in the house JSON backup and reject invalid imported actions',()=>{
 const rules=fixture().settings;
 if(B.FORMAT){const b=B.create({presenceRules:rules},{});assert.deepEqual(B.validate(JSON.parse(JSON.stringify(b)),{}).data.presenceRules,rules);assert.throws(()=>B.create({presenceRules:{...rules,enabled:'yes'}},{}));}
 else{const ids=['master','bedroom2','living','kitchen','bath1','bath2','hall','balcony'],data={'casa-nl-realistic-v2':ids.map((id,i)=>({id,light:false,...(i<4?{blind:0}:{})})),'casa-nl-room-layout-v1':Object.fromEntries(ids.map(id=>[id,{name:null,lx:50,ly:50}])),'casa-nl-show-banners':true,'casa-nl-environment-v1':{city:null,mode:'auto'},'casa-nl-presence-rules-v1':rules};const b={application:'Casa NL',schemaVersion:1,data};assert.deepEqual(B.parse(JSON.stringify(b)).data['casa-nl-presence-rules-v1'],rules);data['casa-nl-presence-rules-v1']={...rules,enabled:'yes'};assert.throws(()=>B.parse(JSON.stringify(b)));}
});
