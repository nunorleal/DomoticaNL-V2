/* Periodic Cloud reads belong to the verified emitter; receivers get shared states and bounded direct command feedback. */
(function(){
 'use strict';
 const C=window.CasaShellyLiveCore,house=document.currentScript.dataset.house;
 let ctx=null,channel=null,cache=new Map(),pulling=null,lastPull=0,revision='',nextFull=0,nextRequests=0,busyRefresh=false,requesting=false,status='A aguardar ligação ao Supabase.',lastStatus='';
 const processed=new Map(),pendingRequests=new Map();let appliedRevision='';
 function paint(message){status=message;let el=document.querySelector('[data-shelly-live-status]');const host=document.querySelector('.history-sync-dialog');if(!el&&host){el=document.createElement('p');el.className='energy-hint';el.dataset.shellyLiveStatus='';el.setAttribute('role','status');host.append(el)}if(el)el.textContent=message;if(lastStatus!==message){lastStatus=message;window.dispatchEvent(new Event('shellylivestatus'))}}
 const current=c=>ctx===c&&!!c?.owner;
 function rpcError(error){return ['PGRST202','42P01','42883'].includes(error?.code)?'Falta ativar a partilha de estados Shelly no Supabase.':'Não foi possível partilhar os estados Shelly. Verifique a ligação ao Supabase.'}
 async function pull(c,force=false){
  if(!current(c))return new Map();if(pulling)return pulling;
  if(!force&&Date.now()-lastPull<2000)return cache;
  const task=(async()=>{
   const {data,error}=await c.client.from('casa_shelly_live').select('server,device_id,observed_at,device').eq('house',house).limit(256);
   if(!current(c))return new Map();if(error){paint(rpcError(error));throw Error(rpcError(error))}
   const next=new Map();for(const row of data||[]){try{const host=C.server(row.server),r=C.validate(row);next.set(host+'|'+r.id,r)}catch{}}
   cache=next;lastPull=Date.now();const value=JSON.stringify([...cache].map(([key,r])=>[key,r,Date.now()-r.at<=45000,Date.now()-r.at<=120000]));
   if(!c.writer()){const newest=Math.max(0,...[...cache.values()].map(r=>r.at));paint(newest&&Date.now()-newest<=45000?'Estados Shelly recebidos do emissor pelo Supabase.':newest?'Últimos estados Shelly guardados · a aguardar o emissor.':'A aguardar os primeiros estados Shelly do emissor.');if(revision!==value){revision=value;window.dispatchEvent(new Event('casashellylivechange'))}}
   return cache;
  })();pulling=task;try{return await task}finally{if(pulling===task)pulling=null}
 }
 async function publish(c,server,rows){
  if(!current(c)||!c.writer())return;
  const writer=c.getWriter(),{data,error}=await c.client.rpc('casa_publish_shelly_live',{p_house:house,p_writer:writer?.key,p_server:server,p_rows:rows});
  if(!current(c))return;if(error||data!=='saved'){paint(error?rpcError(error):'A partilha aguarda a confirmação do emissor.');return}
  paint('Este emissor consulta os Shelly e partilha os estados pelo Supabase.');
 }
 async function notify(c,server,ids){
  if(!current(c))return;
  if(c.writer())return;
  const {error}=await c.client.rpc('casa_request_shelly_refresh',{p_house:house,p_server:server,p_ids:ids});
  if(current(c)&&error)paint('Comando enviado diretamente ao Shelly. A confirmação pelo emissor aguarda ligação ao Supabase.');
 }
 const bridge=C.create({context:()=>ctx,verify:async c=>current(c)&&await c.ensureWriter(),pull,publish,notify});
 async function refresh(ids){
  if(busyRefresh||document.hidden)return false;
  const adapter=window.CasaShelly||window.CasaCloudRead;if(!adapter?.refreshLive||adapter.hasUnsavedChanges?.()||window.CasaShellySetup?.isDirty?.()||adapter.isBusy?.())return false;
  busyRefresh=true;try{await adapter.refreshLive(ids);return true}finally{busyRefresh=false}
 }
 async function applyShared(){const expected=revision;if(expected!==appliedRevision&&await refresh()&&revision===expected)appliedRevision=expected}
 async function consumeRequests(c){
  if(!current(c)||!c.writer()||!pendingRequests.size)return;
  const pending=[...pendingRequests.values()];
  if(await refresh([...new Set(pending.map(r=>r.device_id))])&&current(c)&&c.writer())for(const r of pending){const key=r.server+'|'+r.device_id;processed.set(key,r.requested_at);if(pendingRequests.get(key)?.requested_at===r.requested_at)pendingRequests.delete(key)}
 }
 async function requests(c){
  if(requesting||!current(c)||!c.writer())return;requesting=true;
  try{
   const {data,error}=await c.client.from('casa_shelly_refresh').select('server,device_id,requested_at').eq('house',house).gte('requested_at',new Date(Date.now()-120000).toISOString()).limit(256);
   if(error||!current(c)||!c.writer())return;
   const pending=(data||[]).filter(r=>processed.get(r.server+'|'+r.device_id)!==r.requested_at);
   for(const r of pending)pendingRequests.set(r.server+'|'+r.device_id,r);await consumeRequests(c);
  }finally{requesting=false}
 }
 async function tick(force=false){
  const c=ctx;if(!current(c)||document.hidden)return;
  try{
   if(c.writer()){
    await consumeRequests(c);
    if(Date.now()>=nextFull){if(await refresh())nextFull=Date.now()+30000}
    if(Date.now()>=nextRequests){nextRequests=Date.now()+10000;await requests(c)}
   }else{if(force||Date.now()-lastPull>=10000)await pull(c,force);await applyShared()}
  }catch{paint('Ligação aos estados Shelly indisponível · últimos dados preservados.')}
 }
 function connect(client,owner,{getWriter,ensureWriter}){
  if(ctx?.owner===owner&&ctx?.client===client){void tick(true);return;}
  if(channel&&ctx?.client)void ctx.client.removeChannel(channel);channel=null;
  ctx=owner?{client,owner,getWriter,ensureWriter,writer:()=>getWriter()?.enabled===true}:null;
  cache=new Map();revision='';pulling=null;lastPull=0;nextFull=0;nextRequests=0;processed.clear();pendingRequests.clear();appliedRevision='';
  paint(owner?'A ligar à partilha de estados Shelly…':'Inicie sessão no Supabase para receber os estados do emissor.');
  if(!ctx)return;const c=ctx;
  // Fetch the stored snapshot first. WebSocket availability is not a startup prerequisite.
  void tick(true);
  try{
  channel=client.channel('shelly-live-'+house+'-'+owner)
   .on('postgres_changes',{event:'*',schema:'public',table:'casa_shelly_live',filter:'house=eq.'+house},()=>{if(current(c)&&!c.writer())void tick(true)})
   .on('postgres_changes',{event:'*',schema:'public',table:'casa_shelly_refresh',filter:'house=eq.'+house},()=>{if(current(c)&&c.writer()){nextRequests=0;void tick()}})
   .subscribe(state=>{if(current(c)&&state==='SUBSCRIBED')void tick(true)});
  }catch{channel=null;/* HTTP polling remains active if Realtime cannot start. */}
 }
 function disconnect(){const old=ctx;ctx=null;cache=new Map();revision='';appliedRevision='';pendingRequests.clear();pulling=null;lastPull=0;if(channel&&old?.client)void old.client.removeChannel(channel);channel=null}
 window.CasaShellyLive={...bridge,connect,disconnect,status:()=>status,receiving:()=>!!ctx&&!ctx.writer()};
 window.addEventListener('casashellylivechange',()=>{void applyShared().catch(()=>{})});
 for(const name of ['online','pageshow','focus'])window.addEventListener(name,()=>void tick(true));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){nextFull=0;void tick(true)}});
 setInterval(()=>void tick(),1000);
})();
