const {test}=require('node:test'),assert=require('node:assert/strict');
class El{constructor(){this.children=[];this.handlers={};this.hidden=false;this.dataset={};this.textContent='';this.value='';this.parts={}}get textContent(){return (this._text||'')+this.children.map(v=>typeof v==='string'?v:v.textContent).join('')}set textContent(v){this._text=String(v);this.children=[]}set innerHTML(v){for(const key of ['form','input','.device-registry-list','[role=status]','[data-device-refresh]','[data-device-cancel]','[data-published-version]','h3'])this.parts[key]=new El()}querySelector(k){return this.parts[k]}append(...v){this.children.push(...v)}replaceChildren(){this.children=[]}addEventListener(k,f){this.handlers[k]=f}async fire(k,e={}){return this.handlers[k]?.({preventDefault(){},...e})}}
const settle=()=>new Promise(r=>setImmediate(r));
test('Device client persists local identity, accepts once, clears stale state and resets on account switch',async()=>{
 global.document={hidden:false,createElement:()=>new El(),addEventListener(){}};Object.defineProperty(global,'navigator',{value:{onLine:true,userAgent:'Android',platform:'Linux',maxTouchPoints:1},configurable:true});const events={};global.window={addEventListener:(k,f)=>events[k]=f};
 let session={user:{id:'owner-a'}},accepted=0,mode='ok',calls=[],registeredId;
 const storage=new Map(),api={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 const client={rpc:async(name,args)=>{calls.push({name,args});registeredId=args.p_device;return mode==='error'?{error:{code:'PGRST202'}}:{data:{serverNow:new Date().toISOString(),devices:[{id:args.p_device,name:'Samsung',lastSeen:new Date().toISOString(),ready:true,emitter:accepted>0}],request:{id:'request-1',target:args.p_device,status:'accepted'}}}}};
 const nativeInterval=global.setInterval;let tick;global.setInterval=f=>{tick=f;return 0};global.clearInterval=()=>{};
 const host=new El(),{mount}=require('../device-registry.js');
 const registry=mount({house:'t2',host,getSession:()=>session,getClient:()=>client,getWriter:()=>({key:'writer-key'}),readiness:()=>({ready:true}),accept:async()=>accepted++,storage:api});
 registry.connect();await settle();const id=registeredId;assert.equal(accepted,1);assert.equal(calls[0].args.p_name,'Tablet / Android');assert.equal(storage.size,1);assert(!JSON.stringify([...storage]).includes('writer-key'));await registry.refresh();assert.equal(accepted,1);
 const box=host.children[0];assert.match(box.querySelector('h3').textContent,/1 ativo/);assert.match(box.querySelector('[role=status]').textContent,/confirmada/);
 events.offline();assert.equal(box.querySelector('.device-registry-list').children.length,0);assert.match(box.querySelector('[role=status]').textContent,/Sem ligação/);
 mode='error';await registry.refresh();assert.match(box.querySelector('[role=status]').textContent,/device-registry.sql/);assert.equal(box.querySelector('.device-registry-list').children.length,0);
 mode='ok';session={user:{id:'owner-b'}};registry.connect();await settle();assert.notEqual(registeredId,id);assert.equal(storage.size,2);
 session=null;registry.connect();assert.equal(box.hidden,true);assert.equal(box.querySelector('.device-registry-list').children.length,0);
 global.setInterval=nativeInterval;
});
test('device versions render alongside roles and old backend remains usable',async()=>{
 const {mount}=require('../device-registry.js');
 const nativeInterval=global.setInterval,nativeClear=global.clearInterval;global.setInterval=()=>0;global.clearInterval=()=>{};
 global.document={hidden:false,createElement:()=>new El(),addEventListener(){}};Object.defineProperty(global,'navigator',{value:{onLine:true,userAgent:'Android',platform:'Linux',maxTouchPoints:1},configurable:true});global.window={addEventListener(){}};
 const calls=[],disk=new Map(),storage={getItem:k=>disk.get(k)||null,setItem:(k,v)=>disk.set(k,v)},host=new El();
 const client={rpc:async(name,args)=>{calls.push(args);if('p_version'in args)return {error:{code:'PGRST202'}};return {data:{serverNow:new Date().toISOString(),devices:[{id:args.p_device,name:'This tablet',lastSeen:new Date().toISOString(),ready:true,emitter:false},{id:'remote',name:'Samsung',version:'2.290',lastSeen:new Date().toISOString(),ready:true,emitter:true},{id:'legacy',name:'Old tablet',lastSeen:new Date().toISOString(),ready:true,emitter:false}],request:null}}}};
 try{
 const registry=mount({house:'t2',host,appVersion:'2.291',getSession:()=>({user:{id:'owner'}}),getClient:()=>client,getWriter:()=>({key:'writer-key'}),readiness:()=>({ready:true}),accept:async()=>{},storage});registry.connect();await settle();
 assert.equal(calls.length,2);assert.equal(calls[0].p_version,'2.291');assert.equal('p_version'in calls[1],false);
 const box=host.children[0],rows=box.querySelector('.device-registry-list').children,detail=i=>rows[i].children[0].children[1].textContent;
 assert.match(detail(0),/Recetor · v2.291/);assert.match(detail(1),/Emissor · v2.290/);assert.match(detail(2),/Versão não comunicada/);assert.match(box.querySelector('[role=status]').textContent,/device-registry-version.sql/);
 }finally{global.setInterval=nativeInterval;global.clearInterval=nativeClear}
});
