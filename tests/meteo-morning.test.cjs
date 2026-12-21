const {test}=require('node:test'),assert=require('node:assert/strict'),M=require('../meteo-core.js');
const now=Date.UTC(2026,11,2,7,30),context={visible:true,red:true,now,sunrise:Date.UTC(2026,11,2,7,39),sunset:Date.UTC(2026,11,2,17,10),morningBlindStart:'06:00',timezone:'Europe/Lisbon'};
test('morning button remains until confirmed fully open, in every palette and while state is unknown',()=>{
 for(const red of [true,false])for(const position of [0,1,50,99])assert.equal(M.morningBlindVisible({...context,red},{configured:true,ready:true,position}),true);
 assert.equal(M.morningBlindVisible(context,{configured:true,ready:false,position:null}),true);
 assert.equal(M.morningBlindVisible(context,{configured:true,ready:true,position:100}),false);
 assert.equal(M.morningBlindVisible(context,{configured:true,ready:false,openedToday:true}),false);
 assert.equal(M.morningBlindVisible(context,{configured:false,ready:false}),false);assert.equal(M.morningBlindVisible(context,null),false);
 for(const patch of [{visible:false},{now:context.sunset},{now:NaN},{morningBlindStart:'07:31'},{morningBlindStart:'24:00'},{timezone:'invalid-zone'}])assert.equal(M.morningBlindVisible({...context,...patch},{configured:true}),false);
 assert.equal(M.morningBlindVisible({...context,sunrise:NaN,sunset:NaN},{configured:true}),true);
});
test('chosen local morning time works before sunrise and through daylight-saving time',()=>{
 const blind={configured:true,ready:true,position:0};assert.equal(M.morningBlindVisible({...context,morningBlindStart:'07:30'},blind),true);
 const summer={...context,now:Date.UTC(2026,6,2,6,30),sunrise:Date.UTC(2026,6,2,5,10),sunset:Date.UTC(2026,6,2,20,10),morningBlindStart:'07:30'};assert.equal(M.morningBlindVisible(summer,blind),true);assert.equal(M.morningBlindVisible({...summer,morningBlindStart:'07:31'},blind),false);
 assert.deepEqual(M.preferences({morningBlindStart:'07:30'}),{morningBlindStart:'07:30'});for(const value of ['24:00','7:30',null,7])assert.throws(()=>M.preferences({morningBlindStart:value}));
});
test('one tap waits for preparation during unrelated reads and sends only one bedroom-open command',async()=>{
 let release,calls=[],blind={configured:true,ready:false,position:null},prepared=0;
 const api={isBusy:()=>true,hasUnsavedChanges:()=>false,prepareMorningBlind:async()=>{prepared++;await new Promise(r=>release=r);blind={configured:true,ready:true,position:40};return true},command:async(...a)=>{calls.push(a);return true}};
 const first=M.morningBlindAction(api,()=>blind,()=>context),second=M.morningBlindAction(api,()=>blind,()=>context);await new Promise(r=>setImmediate(r));assert.equal(prepared,1);assert.equal(calls.length,0);release();assert.equal(await first,true);assert.equal(await second,true);assert.deepEqual(calls,[['master','open']]);
});
test('preparation revalidates visibility, edits and fresh state, never acts offline or already opening/open',async()=>{
 for(const patch of [{ready:false},{position:100},{moving:true},{pending:true}]){let commands=0,blind={configured:true,ready:false};const api={hasUnsavedChanges:()=>false,prepareMorningBlind:async()=>{blind={configured:true,ready:true,position:0,...patch};return true},command:async()=>commands++};assert.equal(await M.morningBlindAction(api,()=>blind,()=>context),false);assert.equal(commands,0)}
 let visible=true,dirty=false,commands=0;const api={hasUnsavedChanges:()=>dirty,prepareMorningBlind:async()=>{visible=false;return true},command:async()=>commands++};assert.equal(await M.morningBlindAction(api,()=>({configured:true,ready:true,position:0}),()=>({...context,visible})),false);assert.equal(commands,0);dirty=true;assert.equal(await M.morningBlindAction(api,()=>({configured:true}),()=>context),false);
});
test('failed commands are never resent automatically and a deliberate new tap remains possible',async()=>{
 let calls=0;const api={isBusy:()=>false,hasUnsavedChanges:()=>false,command:async()=>{calls++;throw Error('network')}};const snapshot=()=>({configured:true,ready:true,position:0});await assert.rejects(M.morningBlindAction(api,snapshot,()=>context));assert.equal(calls,1);api.command=async()=>{calls++;return true};assert.equal(await M.morningBlindAction(api,snapshot,()=>context),true);assert.equal(calls,2);
});

test('full morning opening before sunrise releases both red and dimming until sunset',()=>{
 const {bedsideMode}=require('../meteo-core.js'),now=Date.UTC(2026,11,3,7,30),sunrise=Date.UTC(2026,11,3,7,40),sunset=Date.UTC(2026,11,3,17,10);
 const context={enabled:true,night:true,red:true,now,sunrise,sunset};
 let mode=bedsideMode(null,{...context,blindPosition:0});assert.equal(mode.red,true);
 mode=bedsideMode(mode,{...context,morningRequested:true,blindPosition:40});assert.equal(mode.red,true);
 mode=bedsideMode(mode,{...context,blindPosition:100,blindOpen:true});assert.equal(mode.red,false);assert.equal(mode.night,false);
 mode=bedsideMode(mode,{...context,now:now+60000,blindPosition:null,blindOpen:false});assert.equal(mode.red,false);assert.equal(mode.night,false);
 mode=bedsideMode(JSON.parse(JSON.stringify(mode)),{...context,now:now+120000,blindPosition:null});assert.equal(mode.red,false);assert.equal(mode.night,false);
});
