const {test}=require('node:test'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto'),Core=require('../device-lock-core.js');
function fixture(){const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},key='casa-device-lock-t2-v1';return {storage,key,values,make:()=>Core.create({storage,key,crypto:webcrypto})}}
test('Disabled by default, hashed local password, correct/incorrect unlock and reload continuity',async()=>{
 const f=fixture(),c=f.make();assert.deepEqual(c.snapshot(),{enabled:false,locked:false,configured:false});assert.equal(c.arm(),false);
 await c.configure({enabled:true,password:'Fiction-only-1234'});const text=f.storage.getItem(f.key);assert(!text.includes('Fiction-only-1234'));assert(Core.valid(JSON.parse(text)));assert.equal(f.values.size,1);
 assert.equal(c.arm(),true);assert.equal(f.make().snapshot().locked,true);assert.equal(await c.unlock('wrong'),false);assert.equal(c.snapshot().locked,true);assert.equal(await c.unlock('Fiction-only-1234',()=>false),false);assert.equal(c.snapshot().locked,true);assert.equal(await c.unlock('Fiction-only-1234'),true);assert.equal(f.make().snapshot().locked,false);
});
test('Changing or disabling needs current password; rejected writes preserve configuration',async()=>{
 const f=fixture(),c=f.make();await c.configure({enabled:true,password:'First-fiction'});const before=f.storage.getItem(f.key);
 await assert.rejects(c.configure({enabled:false,currentPassword:'wrong'}),/incorreta/);assert.equal(f.storage.getItem(f.key),before);
 await assert.rejects(c.configure({enabled:true,currentPassword:'First-fiction',password:'x'}),/4 a 256/);assert.equal(f.storage.getItem(f.key),before);
 await c.configure({enabled:true,currentPassword:'First-fiction',password:'Second-fiction'});c.arm();assert.equal(await c.unlock('First-fiction'),false);assert.equal(await c.unlock('Second-fiction'),true);
 await c.configure({enabled:false,currentPassword:'Second-fiction'});assert.equal(c.arm(),false);await assert.rejects(c.configure({enabled:true}),/4 a 256/);
});
test('Storage failure cannot silently enable protection; arming fails closed in memory',async()=>{
 const f=fixture(),c=f.make();const save=f.storage.setItem;f.storage.setItem=()=>{throw Error('Quota')};await assert.rejects(c.configure({enabled:true,password:'Fiction-only'}),/Quota/);assert.equal(c.snapshot().enabled,false);
 f.storage.setItem=save;await c.configure({enabled:true,password:'Fiction-only'});f.storage.setItem=()=>{throw Error('Quota')};assert.throws(()=>c.arm(),/Quota/);assert.equal(c.snapshot().locked,true);
});
test('Passwords use distinct salts, invalid configs rejected and browser crypto required',async()=>{
 const f=fixture(),c=f.make();await c.configure({enabled:true,password:'Fiction-only'});const a=f.storage.getItem(f.key);await c.configure({enabled:true,password:'Fiction-only',currentPassword:'Fiction-only'});assert.notEqual(f.storage.getItem(f.key),a);
 assert.throws(()=>Core.valid({v:1,enabled:true,locked:true,salt:'bad',hash:'bad'}));const d=Core.create({storage:fixture().storage,key:'other',crypto:{}});await assert.rejects(d.configure({enabled:true,password:'Fiction-only'}),/HTTPS/);
});
