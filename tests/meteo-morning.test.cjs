const {test}=require('node:test'),assert=require('node:assert/strict');
test('morning blind button requires red, daylight and a confirmed fully closed blind',()=>{
 const {morningBlindVisible:v}=require('../meteo-core.js'),c={red:true,now:100,sunrise:100,sunset:200},b={ready:true,position:0};
 assert.equal(v(c,b),true);assert.equal(v({...c,now:199},b),true);
 for(const patch of [{red:false},{now:99},{now:200},{now:201},{sunrise:NaN},{sunset:NaN},{sunrise:201},{sunset:100},{sunset:86400101}])assert.equal(v({...c,...patch},b),false);
 for(const blind of [null,{ready:false,position:0},{ready:true,position:null},{ready:true,position:1},{ready:true,position:100}])assert.equal(v(c,blind),false);
});
test('morning action revalidates state at click, commands only master open, never retries',async()=>{
 const {morningBlindAction:a}=require('../meteo-core.js');let calls=[],b={ready:true,position:0},c={red:true,now:150,sunrise:100,sunset:200};
 const api={isBusy:()=>false,hasUnsavedChanges:()=>false,command:async(...args)=>{calls.push(args);return true}};
 assert.equal(await a(api,()=>b,()=>c),true);assert.deepEqual(calls,[['master','open']]);
 calls=[];b={ready:false,position:0};assert.equal(await a(api,()=>b,()=>c),false);assert.deepEqual(calls,[]);
 b={ready:true,position:0};c.red=false;assert.equal(await a(api,()=>b,()=>c),false);c.red=true;
 api.isBusy=()=>true;assert.equal(await a(api,()=>b,()=>c),false);api.isBusy=()=>false;api.hasUnsavedChanges=()=>true;assert.equal(await a(api,()=>b,()=>c),false);assert.deepEqual(calls,[]);
 api.hasUnsavedChanges=()=>false;api.command=async()=>{calls.push('rejected');return undefined};assert.equal(await a(api,()=>b,()=>c),false);assert.deepEqual(calls,['rejected']);
 api.command=async()=>{calls.push('error');throw Error('network')};await assert.rejects(a(api,()=>b,()=>c));assert.deepEqual(calls,['rejected','error']);
});


test('chosen local morning time allows the button before sunrise and keeps all state guards',async()=>{
 const M=require('../meteo-core.js'),now=Date.UTC(2026,11,2,7,30),b={ready:true,position:0};
 const c={red:true,now,sunrise:Date.UTC(2026,11,2,7,39),sunset:Date.UTC(2026,11,2,17,10),morningBlindStart:'06:00',timezone:'Europe/Lisbon'};
 assert.equal(M.morningBlindVisible(c,b),true);
 assert.equal(M.morningBlindVisible({...c,morningBlindStart:'07:30'},b),true);
 for(const patch of [{morningBlindStart:'07:31'},{morningBlindStart:'24:00'},{morningBlindStart:'6:00'},{timezone:'invalid-zone'},{red:false},{now:c.sunset}])assert.equal(M.morningBlindVisible({...c,...patch},b),false);
 for(const blind of [{ready:false,position:0},{ready:true,position:1},null])assert.equal(M.morningBlindVisible(c,blind),false);
 const summer={...c,now:Date.UTC(2026,6,2,6,30),sunrise:Date.UTC(2026,6,2,5,10),sunset:Date.UTC(2026,6,2,20,10),morningBlindStart:'07:30'};
 assert.equal(M.morningBlindVisible(summer,b),true);assert.equal(M.morningBlindVisible({...summer,morningBlindStart:'07:31'},b),false);
 let calls=[];const api={isBusy:()=>false,hasUnsavedChanges:()=>false,command:async(...a)=>{calls.push(a);return true}};
 assert.equal(await M.morningBlindAction(api,()=>b,()=>c),true);assert.deepEqual(calls,[['master','open']]);
 calls=[];assert.equal(await M.morningBlindAction(api,()=>b,()=>({...c,morningBlindStart:'08:00'})),false);assert.equal(calls.length,0);
 assert.deepEqual(M.preferences({morningBlindStart:'07:30'}),{morningBlindStart:'07:30'});
 for(const value of ['24:00','7:30',null,7])assert.throws(()=>M.preferences({morningBlindStart:value}));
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
