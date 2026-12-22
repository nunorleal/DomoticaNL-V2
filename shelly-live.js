/* Periodic Cloud reads belong to the verified emitter; receivers get shared states and bounded direct command feedback. */
(function(){
 'use strict';
 const C=window.CasaShellyLiveCore,house=document.currentScript.dataset.house;
 let ctx=null,channel=null,cache=new Map(),pulling=null,lastPull=0,revision='',nextFull=0,nextRequests=0,busyRefresh=false,requesting=false,status='A aguardar ligação ao Supabase.',lastStatus='';
 const processed=new Map(),pendingRequests=new Map();let realtimeReady=false,eventRevision=0,channelWriter=null;let appliedRevision='',scopeKey='',nextFocus=0,focusKey='',focusSending=false,ticking=false;const rhythm=C.adaptive({now:()=>Date.now()});
 function paint(message){status=message;let el=document.querySelector('[data-shelly-live-status]');const host=document.querySelector('.history-sync-dialog');if(!el&&host){el=document.createElement('p');el.className='energy-hint';el.dataset.shellyLiveStatus='';el.setAttribute('role','status');host.append(el)}if(el)el.textContent=message;if(lastStatus!==message){lastStatus=message;window.dispatchEvent(new Event('shellylivestatus'))}}
 const current=c=>ctx===c&&!!c?.owner;
 function rpcError(error){return ['PGRST202','42P01','42883'].includes(error?.code)?'Falta ativar a partilha de estados Shelly no Supabase.':'Não foi possível partilhar os estados Shelly. Verifique a ligação ao Supabase.'}
 async function pull(c,force=false){
  if(!current(c))return new Map();if(pulling)return pulling;
  if(!force&&Date.now()-lastPull<2000)return cache;
  const task=(async()=>{
   const {data,error}=await c.client.from('casa_shelly_live').select('server,device_id,observed_at,device').eq('house',house).limit(256);
   if(!current(c))return new Map();if(error){paint(rpcError(error));throw Error(rpcError(error))}
   const next=new Map();for(const row of data||[]){try{const host=C.server(row.server),r=C.validate(row);next.set(host+'|'+r.id,{...r,versionAt:r.at})}catch{}}
   cache=next;await readReceipts(c);if(!current(c))return new Map();lastPull=Date.now();const value=JSON.stringify([...cache].map(([key,r])=>[key,r,Date.now()-r.at<=45000,Date.now()-r.at<=120000]));
   if(!c.writer()){const newest=Math.max(0,...[...cache.values()].map(r=>r.at));paint(newest&&Date.now()-newest<=45000?'Estados Shelly recebidos do emissor pelo Supabase.':newest?'Últimos estados Shelly guardados · a aguardar o emissor.':'A aguardar os primeiros estados Shelly do emissor.');if(revision!==value){revision=value;window.dispatchEvent(new Event('casashellylivechange'))}}
   return cache;
  })();pulling=task;try{return await task}finally{if(pulling===task)pulling=null}
 }
 async function acceptReceipt(c,row){
  if(!current(c)||c.writer()||row?.house!==house||row?.owner_id!==c.owner||!Array.isArray(row.observations))return;
  const host=C.server(row.server),missing=[];
  const valid=row.observations.filter(v=>typeof v.id==='string'&&/^[a-f0-9]{6,32}$/.test(v.id)&&Number.isSafeInteger(v.at)&&Number.isSafeInteger(v.version)&&v.version>0&&v.at>=v.version&&v.at<=Date.now()+300000);
  for(const v of valid){const old=cache.get(host+'|'+v.id);if(!old||(old.versionAt??old.at)<v.version)missing.push(v.id)}
  for(let i=0;i<missing.length;i+=10){const {data,error}=await c.client.from('casa_shelly_live').select('server,device_id,observed_at,device').eq('house',house).eq('server',host).in('device_id',missing.slice(i,i+10));if(error)throw error;if(!current(c)||c.writer())return;for(const value of data||[]){const d=C.validate(value),key=host+'|'+d.id,old=cache.get(key);if(!old||(old.versionAt??old.at)<=d.at)cache.set(key,{...d,versionAt:d.at})}}
  for(const v of valid){const key=host+'|'+v.id,d=cache.get(key);if(d&&(d.versionAt??d.at)===v.version&&d.at<=v.at)cache.set(key,{...d,at:v.at})}
  revision='receipt:'+ ++eventRevision;window.dispatchEvent(new Event('casashellylivechange'));
 }
 async function readReceipts(c){
  if(!current(c)||c.writer())return;
  const {data,error}=await c.client.from('casa_shelly_receipts').select('owner_id,house,server,observations').eq('house',house).limit(16);
  if(error)return;for(const row of data||[])await acceptReceipt(c,row);
 }
 async function publish(c,server,rows){
  if(!current(c)||!c.writer())return;
  if(scope()?.server===server)rhythm.observe(rows);
  const writer=c.getWriter(),clean=rows.map(r=>({...r,device:C.stableDevice(r.device)})),args={p_house:house,p_writer:writer?.key,p_server:server,p_rows:clean};let result=await c.client.rpc('casa_publish_shelly_live_economy',args);if(['PGRST202','42883'].includes(result.error?.code))result=await c.client.rpc('casa_publish_shelly_live',args);const {data,error}=result;
  if(!current(c))return;if(error||data!=='saved'){paint(error?rpcError(error):'A partilha aguarda a confirmação do emissor.');return}
  paint('Este emissor consulta os Shelly e partilha os estados pelo Supabase.');
 }
 async function notify(c,server,ids){
  if(!current(c))return;
  if(c.writer())return;
  const {error}=await c.client.rpc('casa_request_shelly_refresh',{p_house:house,p_server:server,p_ids:ids});
  if(current(c)&&error)paint('Não foi possível pedir novos estados ao emissor. A aguardar ligação ao Supabase.');
 }
 const bridge=C.create({context:()=>ctx,verify:async c=>current(c)&&await c.ensureWriter(),pull:c=>current(c)&&cache.size?Promise.resolve(cache):pull(c),publish,notify});
 function scope(){
  const s=(window.CasaShelly||window.CasaCloudRead)?.liveScope?.();if(!s)return null;
  try{s.server=C.server(s.server)}catch{return null}
  s.ids=[...new Set(s.ids.map(id=>id.toLowerCase()))];const key=s.server+'|'+JSON.stringify(s.ids);if(key!==scopeKey){rhythm.clear();scopeKey=key}rhythm.configure(s.ids);s.focus=(s.focus||[]).map(id=>id.toLowerCase()).filter(id=>s.ids.includes(id));return s;
 }
 async function advertise(c,s){
  const key=s?s.server+'|'+JSON.stringify(s.focus):'';if(key!==focusKey){focusKey=key;nextFocus=0}
  if(!s?.focus.length||focusSending||Date.now()<nextFocus)return;focusSending=true;nextFocus=Date.now()+5000;
  try{for(let i=0;i<s.focus.length&&current(c)&&!c.writer();i+=10)await notify(c,s.server,s.focus.slice(i,i+10))}finally{focusSending=false}
 }
 async function refresh(ids,adaptive=false){
  if(busyRefresh||document.hidden)return false;
  const adapter=window.CasaShelly||window.CasaCloudRead;if(!adapter?.refreshLive||adapter.hasUnsavedChanges?.()||window.CasaShellySetup?.isDirty?.()||adapter.isBusy?.())return false;
  busyRefresh=true;try{await adapter.refreshLive(ids,{adaptive});return true}finally{busyRefresh=false}
 }
 async function applyShared(){const expected=revision;if(expected!==appliedRevision&&await refresh()&&revision===expected)appliedRevision=expected}
 async function consumeRequests(c){
  if(!current(c)||!c.writer())return;
  const s=scope();if(s){
   for(const [key,r]of pendingRequests)if(r.server!==s.server||!s.ids.includes(r.device_id)){pendingRequests.delete(key);processed.set(key,r.requested_at)}
   const ids=rhythm.select(s.focus,s.retryAt);if(!ids.length||(window.CasaShelly||window.CasaCloudRead)?.isBusy?.())return;rhythm.attempted(ids);
   const pending=[...pendingRequests.values()].filter(r=>ids.includes(r.device_id));
   if(await refresh(ids,true)&&current(c)&&c.writer())for(const r of pending){const key=r.server+'|'+r.device_id;processed.set(key,r.requested_at);if(pendingRequests.get(key)?.requested_at===r.requested_at)pendingRequests.delete(key)}
   return;
  }
  if(!pendingRequests.size)return;
  const pending=[...pendingRequests.values()];
  if(await refresh([...new Set(pending.map(r=>r.device_id))])&&current(c)&&c.writer())for(const r of pending){const key=r.server+'|'+r.device_id;processed.set(key,r.requested_at);if(pendingRequests.get(key)?.requested_at===r.requested_at)pendingRequests.delete(key)}
 }
 async function requests(c){
  if(requesting||!current(c)||!c.writer())return;requesting=true;
  try{
   const {data,error}=await c.client.from('casa_shelly_refresh').select('server,device_id,requested_at').eq('house',house).gte('requested_at',new Date(Date.now()-120000).toISOString()).limit(256);
   if(error||!current(c)||!c.writer())return;
   const pending=(data||[]).filter(r=>processed.get(r.server+'|'+r.device_id)!==r.requested_at);
   for(const r of pending){const key=r.server+'|'+r.device_id;if(pendingRequests.get(key)?.requested_at!==r.requested_at){pendingRequests.set(key,r);if(scope()?.server===r.server)rhythm.request([r.device_id])}}await consumeRequests(c);
  }finally{requesting=false}
 }
 async function tick(force=false){
  const c=ctx;if(!current(c)||document.hidden||ticking)return;ticking=true;
  try{
   if(channelWriter!==c.writer())subscribe(c);
   if(c.writer()){
    await consumeRequests(c);
    if(!scope()&&Date.now()>=nextFull){if(await refresh())nextFull=Date.now()+30000}
    if(Date.now()>=nextRequests){nextRequests=Date.now()+5000;await requests(c)}
   }else{const s=scope();void advertise(c,s).catch(()=>{});if(!current(c)||c.writer())return;if(force||Date.now()-lastPull>=(realtimeReady?300000:(s?.focus.length?5000:10000)))await pull(c,force);await applyShared()}
  }catch{paint('Ligação aos estados Shelly indisponível · últimos dados preservados.')}finally{ticking=false}
 }
 function subscribe(c){
  if(channel)void c.client.removeChannel(channel);channel=null;realtimeReady=false;channelWriter=c.writer();
  try{channel=c.client.channel('shelly-live-'+house+'-'+c.owner);
   if(channelWriter)channel.on('postgres_changes',{event:'*',schema:'public',table:'casa_shelly_refresh',filter:'house=eq.'+house},()=>{if(current(c)&&c.writer()){nextRequests=0;void tick()}});
   else channel.on('postgres_changes',{event:'*',schema:'public',table:'casa_shelly_receipts',filter:'house=eq.'+house},payload=>{if(current(c)&&!c.writer()){if(payload?.new)void acceptReceipt(c,payload.new).catch(()=>void tick(true));else void tick(true)}});
   channel.subscribe(state=>{if(!current(c))return;realtimeReady=state==='SUBSCRIBED';if(realtimeReady)void tick(true)});
  }catch{channel=null}
 }
 function connect(client,owner,{getWriter,ensureWriter}){
  if(ctx?.owner===owner&&ctx?.client===client){void tick(true);return;}
  if(channel&&ctx?.client)void ctx.client.removeChannel(channel);channel=null;
  ctx=owner?{client,owner,getWriter,ensureWriter,writer:()=>getWriter()?.enabled===true}:null;
  realtimeReady=false;eventRevision=0;channelWriter=null;rhythm.clear();scopeKey='';nextFocus=0;focusKey='';cache=new Map();revision='';pulling=null;lastPull=0;nextFull=0;nextRequests=0;processed.clear();pendingRequests.clear();appliedRevision='';
  paint(owner?'A ligar à partilha de estados Shelly…':'Inicie sessão no Supabase para receber os estados do emissor.');
  if(!ctx)return;const c=ctx;
  subscribe(c);
  // Fetch the stored snapshot first. WebSocket availability is not a startup prerequisite.
  void tick(true);

 }
 function reception(){
  if(!ctx||ctx.writer())return null;
  const s=scope();if(!s)return null;
  const now=Date.now();let received=0,fresh=0,offline=0,lastReceived=0;
  for(const id of s.ids){const r=cache.get(s.server+'|'+id);if(!r)continue;received++;if(r.device?.online===false&&!r.device.error)offline++;lastReceived=Math.max(lastReceived,r.at);if(r.at<=now&&now-r.at<=45000)fresh++}
  return {total:s.ids.length,received,fresh,offline,lastReceived};
 }
 function disconnect(){realtimeReady=false;rhythm.clear();scopeKey='';nextFocus=0;focusKey='';const old=ctx;ctx=null;cache=new Map();revision='';appliedRevision='';pendingRequests.clear();pulling=null;lastPull=0;if(channel&&old?.client)void old.client.removeChannel(channel);channel=null}
 window.CasaShellyLive={...bridge,connect,disconnect,status:()=>status,reception,receiving:()=>!!ctx&&!ctx.writer()};
 window.addEventListener('casashellylivechange',()=>{void applyShared().catch(()=>{})});
 for(const name of ['online','pageshow','focus'])window.addEventListener(name,()=>void tick(true));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){nextFull=0;void tick(true)}});
 setInterval(()=>void tick(),1000);
})();
