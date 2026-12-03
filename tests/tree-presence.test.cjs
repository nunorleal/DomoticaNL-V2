const {test}=require('node:test'),assert=require('node:assert/strict');
const app='Árvore';
const C=require('../christmas-tree-core.js');
const p=states=>({emitter:true,checkedAt:Date.now(),people:states.map(state=>({state}))});
test(app+' occupancy only decides from fresh confirmed states',()=>{
assert.equal(C.presenceTarget(p(['away','home','unknown'])),true);
assert.equal(C.presenceTarget(p(['away','away','away'])),false);
for(const states of [['unknown','away','away'],['unknown','unknown','unknown'],[]])assert.equal(C.presenceTarget(p(states)),null);
assert.equal(C.presenceTarget({...p(['away','away','away']),checkedAt:Date.now()-180001}),null);
assert.equal(C.presenceTarget({...p(['home','home','home']),checkedAt:Date.now()+1000}),null);
});
test(app+' backward-compatible preference and JSON roundtrip',()=>{
const v={shown:true,position:{room:'living',x:200,y:500}};assert.deepEqual(C.preferences(v),v);
for(const value of [true,false])assert.equal(C.preferences(JSON.parse(JSON.stringify({...v,automaticPresence:value}))).automaticPresence,value);
assert.throws(()=>C.preferences({...v,automaticPresence:'true'}));
});
test(app+' automation only from emitter, avoids duplicate/retried commands and returns manual',async()=>{
let enabled=false,occupancy=p(['home','away','away']),state={configured:true,on:false,canControl:true},dirty=false,calls=[],fail=false;
const a=C.presenceAutomation({enabled:()=>enabled,presence:()=>occupancy,snapshot:()=>state,dirty:()=>dirty,command:async on=>{calls.push(on);if(fail)throw Error('fake');state.on=on}});
await a.run();assert.deepEqual(calls,[]);enabled=true;occupancy.emitter=false;await a.run();assert.deepEqual(calls,[]);
occupancy.emitter=true;dirty=true;await a.run();dirty=false;state.pending=true;await a.run();state.pending=false;assert.deepEqual(calls,[]);
await a.run();await a.run();assert.deepEqual(calls,[true]);occupancy=p(['away','unknown','away']);await a.run();assert.deepEqual(calls,[true]);
occupancy=p(['away','away','away']);await a.run();assert.deepEqual(calls,[true,false]);
occupancy=p(['away','home','away']);fail=true;await a.run();await a.run();assert.deepEqual(calls,[true,false,true]);
enabled=false;await a.run();enabled=true;await a.run();assert.deepEqual(calls,[true,false,true,true]);
});
test(app+' accepted but unconfirmed action is not repeated',async()=>{
let calls=0;const a=C.presenceAutomation({enabled:()=>true,presence:()=>p(['home','away','away']),snapshot:()=>({configured:true,on:false,canControl:true}),dirty:()=>false,command:async()=>calls++});
await a.run();await a.run();assert.equal(calls,1);
});
