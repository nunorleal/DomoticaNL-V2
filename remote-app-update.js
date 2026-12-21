/* Explicit remote updates for both houses of the same signed-in account. No hardware commands. */
(function(){
 'use strict';
 const labels={checking:'A procurar atualização',waiting:'Atualização em espera',reloading:'A atualizar',current:'Pedido remoto concluído',error:'Erro na atualização'};
 function mount({house,host,getSession,getClient,registry,storage=localStorage}){
  if(!registry?.identity)return null;
  const section=document.createElement('section');section.className='remote-app-updates';
  section.innerHTML='<h3>Atualização remota</h3><button type="button" class="secondary-action" data-update-all>Atualizar todas as apps</button><p class="energy-hint">Envia o pedido aos dispositivos das duas casas desta conta. Os que estiverem suspensos verificam-no quando regressarem. É necessária uma versão que suporte pedidos remotos.</p><p role="status" aria-live="polite"></p>';
  host.append(section);const button=section.querySelector('button'),message=section.querySelector('[role=status]');
  let owner=null,engine=null,channel=null,polling=null,requested=false,nextPoll=0,epoch=0;
  let requests=[],receipts=[],engineKey='';
  const current=(id,token)=>owner===id&&epoch===token;
  function paint(value){message.textContent=value}
  function changed(){window.dispatchEvent(new Event('remoteappupdatechange'))}
  function errorText(error){return ['PGRST202','42P01','42883'].includes(error?.code)?'É necessário ativar remote-app-update.sql no Supabase.':'Não foi possível contactar a atualização remota. Tente novamente.'}
  function deviceStatus(targetHouse,id,version){const r=requests.find(r=>r.house===targetHouse&&Date.parse(r.expires_at)>Date.now());if(!r)return '';const ack=receipts.find(a=>a.house===targetHouse&&a.device_id===id&&a.request_id===r.request_id);if(!ack&&version&&window.CasaAppUpdateCore){try{if(window.CasaAppUpdateCore.compare(version,targetHouse==='t2'?'2.294':'1.378')<0)return 'Esta versão ainda não recebe pedidos remotos'}catch{}}return ack?(labels[ack.status]||'Atualização em espera'):'A aguardar confirmação do pedido'}
  async function ack(r,status,text){
   if(!r||!owner||!registry.identity())return;const id=owner,token=epoch;
   const {error}=await getClient().rpc('casa_ack_app_update',{p_house:house,p_device:registry.identity(),p_request:r.request_id,p_status:status,p_version:window.CasaAppUpdate?.current||null,p_message:text.slice(0,160)});
   if(error)throw error;if(current(id,token)){paint(text);nextPoll=0}
  }
  function ensureEngine(){
   const updater=window.CasaAppUpdate,device=registry.identity();if(!owner||!device||!updater)return null;
   const key='casa-device-remote-update-'+house+'-'+owner+'-'+device;
   if(engineKey!==key){const id=owner,token=epoch;engineKey=key;engine=window.CasaRemoteAppUpdateCore.create({current:updater.current,storage,key,visible:()=>current(id,token)&&!document.hidden&&navigator.onLine,allowed:()=>!current(id,token)?'Sessão alterada.':!updater.remoteReady()?(updater.remoteReason()||'A aguardar a verificação de atualização em curso.'):'',check:async()=>{if(!current(id,token)||!updater.remoteReady())throw Error('Local update is busy');return updater.check()},apply:r=>updater.applyRemote(()=>!current(id,token)||Date.parse(r.expires_at)<=Date.now()?'Pedido expirado ou sessão alterada.':''),report:(r,status,text)=>current(id,token)?ack(r,status,text):Promise.resolve()})}
   return engine;
  }
  async function poll(force=false){
   if(!owner||document.hidden||!navigator.onLine)return;if(polling)return polling;if(!force&&Date.now()<nextPoll)return;
   const id=owner,token=epoch,client=getClient();nextPoll=Date.now()+15000;
   const task=(async()=>{
    const [a,b]=await Promise.all([client.from('casa_app_update_requests').select('house,request_id,requested_at,expires_at'),client.from('casa_app_update_receipts').select('house,device_id,request_id,status,app_version,message,updated_at')]);
    if(!current(id,token))return;if(a.error||b.error){paint(errorText(a.error||b.error));return}
    requests=a.data||[];receipts=b.data||[];changed();
    const r=requests.find(r=>r.house===house);if(r)ensureEngine()?.offer(r);
   })();polling=task;try{await task}catch{if(current(id,token))paint('Sem ligação à atualização remota.')}finally{if(polling===task)polling=null}
  }
  async function tick(force=false){await poll(force);const updater=window.CasaAppUpdate,e=ensureEngine();if(!e||e.busy())return;updater.remoteActive(true);try{await e.tick()}finally{updater.remoteActive(false)}}
  async function send(){
   if(requested||!owner)return;if(window.CasaDeviceLock&&!window.CasaDeviceLock.guard(()=>button.click()))return;
   requested=true;button.disabled=true;const id=owner,token=epoch;
   try{
    await registry.refresh();if(!current(id,token)||!registry.identity())return;
    const {error}=await getClient().rpc('casa_request_app_updates',{p_house:house,p_device:registry.identity(),p_request:crypto.randomUUID(),p_all:true});
    if(error)throw error;if(!current(id,token))return;
    paint('Pedido enviado às duas casas. Feche os menus para atualizar também este dispositivo.');await poll(true);
   }catch(error){if(current(id,token))paint(errorText(error))}finally{requested=false;button.disabled=!owner}
  }
  function connect(){
   const next=getSession()?.user.id||null;if(next===owner){void tick(true);return}
   const client=getClient();if(channel&&client)void client.removeChannel(channel);channel=null;
   epoch++;owner=next;engine=null;engineKey='';requests=[];receipts=[];polling=null;nextPoll=0;section.hidden=!owner;button.disabled=!owner;changed();
   if(!owner)return;const id=owner,token=epoch;void tick(true);
   try{channel=client.channel('remote-app-updates-'+house+'-'+owner)
    .on('postgres_changes',{event:'*',schema:'public',table:'casa_app_update_requests'},()=>{if(current(id,token))void tick(true)})
    .on('postgres_changes',{event:'*',schema:'public',table:'casa_app_update_receipts'},()=>{if(current(id,token))void poll(true)})
    .subscribe(state=>{if(state==='SUBSCRIBED'&&current(id,token))void tick(true)})}catch{}
  }
  button.addEventListener('click',()=>void send());
  for(const name of ['online','pageshow','focus'])window.addEventListener(name,()=>void tick(true));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void tick(true)});
  setInterval(()=>void tick(),5000);section.hidden=true;
  window.CasaRemoteAppUpdates.deviceStatus=deviceStatus;
  return {connect,refresh:()=>tick(true),deviceStatus};
 }
 window.CasaRemoteAppUpdates={mount};
})();
