/* Account-scoped device heartbeats. No credentials or hardware commands are sent. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CasaDeviceRegistry=factory()})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const version=value=>typeof value==='string'&&/^\d{1,3}\.\d{1,3}(?:\.\d{1,3})?$/.test(value)?value:null;
 const versionLabel=(row,ownId,current)=>{const value=version(row.id===ownId?current:row.version);return value?'v'+value:'Versão não comunicada'};
 // Only a fresh HTTPS/HTTP publication check can confirm the latest version.
 function releaseState(installed,publication,now=Date.now()){
  const current=version(installed),latest=version(publication?.version),age=now-publication?.checkedAt;
  if(!current||!latest||!Number.isFinite(age)||age<0||age>300000)return 'unknown';
  const a=current.split('.').map(Number),b=latest.split('.').map(Number);
  for(let i=0;i<Math.max(a.length,b.length);i++){const delta=(a[i]||0)-(b[i]||0);if(delta)return delta<0?'behind':'ahead'}
  return 'current';
 }
 const active=(lastSeen,serverNow)=>Number.isFinite(Date.parse(lastSeen))&&Date.parse(serverNow)-Date.parse(lastSeen)<90000;
 function mount({house,host,getSession,getClient,getWriter,readiness,accept,storage=localStorage,appVersion=version(document.querySelector?.('meta[name="application-version"]')?.content)}){
  const box=document.createElement('section');box.className='device-registry';
  box.innerHTML='<h3>Dispositivos</h3><form class="device-registry-name"><label>Nome deste dispositivo<input maxlength="60" required autocomplete="off"></label><button class="secondary-action">Guardar nome</button></form><p class="energy-hint">Ativo: comunicou nos últimos 90 segundos. Os dispositivos fora de casa também aparecem. Só aparecem instalações atualizadas e com sessão iniciada nesta conta.</p><p class="energy-hint device-registry-publication" data-published-version>Versão publicada por verificar.</p><div class="device-registry-list"></div><p role="status" aria-live="polite"></p><button type="button" class="secondary-action" data-device-refresh>Renovar lista</button><button type="button" class="secondary-action" data-device-cancel hidden>Cancelar transferência</button>';
  host.append(box);
  const form=box.querySelector('form'),input=box.querySelector('input'),list=box.querySelector('.device-registry-list'),status=box.querySelector('[role=status]'),refresh=box.querySelector('[data-device-refresh]'),cancel=box.querySelector('[data-device-cancel]'),publicationLabel=box.querySelector('[data-published-version]');
  let busy=false,requestBusy=false,epoch=0,request=null,device=null,owner=null,timer=null,rows=[],serverNow=null,receivedAt=0,publication=null,releasePending=null,releaseAttempt=0;
  const uuid=()=>crypto.randomUUID();
  const localKey=()=>`casa-device-registry-${house}-${owner}`;
  function save(){storage.setItem(localKey(),JSON.stringify(device))}
  function defaultName(){const ua=navigator.userAgent;return /Android/i.test(ua)?'Tablet / Android':/iPad/i.test(ua)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'iPad':/iPhone/i.test(ua)?'iPhone':/Mac/i.test(ua)?'Mac':'Computador'}
  function render(){
   list.replaceChildren();let count=0;
   for(const row of rows){
    const online=active(row.lastSeen,new Date(Date.parse(serverNow)+Date.now()-receivedAt).toISOString());if(online)count++;
    const line=document.createElement('div');line.className='device-registry-row';
    const info=document.createElement('div'),name=document.createElement('strong'),detail=document.createElement('small');
    name.textContent=row.name+(row.id===device?.id?' · este dispositivo':'');
    const installed=row.id===device?.id?appVersion:row.version,state=releaseState(installed,publication),badge=document.createElement('span');
    badge.className='device-registry-version';badge.dataset.versionState=state;
    badge.textContent=versionLabel(row,device?.id,appVersion)+(state==='current'?' · Atualizado':state==='behind'?' · Atualização disponível':'');
    badge.title=state==='current'?'A versão comunicada coincide com a última publicada, verificada às '+new Date(publication.checkedAt).toLocaleTimeString('pt-PT')+'.':state==='behind'?'Última versão publicada: v'+publication.version:state==='ahead'?'Esta versão é mais recente do que a publicada.':'Ainda sem confirmação da versão publicada.';
    detail.append((online?'Ativo':'Inativo')+' · '+(row.emitter?'Emissor':'Recetor')+' · ',badge,' · '+new Date(row.lastSeen).toLocaleString('pt-PT',{timeZone:'Europe/Lisbon'})+(row.ready?'':' · '+(row.reason||'Por preparar')));
    const update=window.CasaRemoteAppUpdates?.deviceStatus?.(house,row.id,row.id===device?.id?appVersion:row.version);if(update)detail.append(' · '+update);
    info.append(name,detail);line.dataset.active=String(online);line.dataset.emitter=String(row.emitter);line.append(info);
    if(!row.emitter){const button=document.createElement('button');button.type='button';button.className='secondary-action';button.textContent=request?.status==='pending'&&request.target===row.id?'Transferência pendente':'Tornar emissor';button.disabled=requestBusy||!row.ready||request?.status==='pending'&&request.target===row.id;button.addEventListener('click',()=>choose(row));line.append(button)}
    list.append(line);
   }
   box.querySelector('h3').textContent='Dispositivos · '+count+' ativo'+(count===1?'':'s');
   cancel.hidden=request?.status!=='pending';cancel.disabled=requestBusy;
  }
  async function verifyPublication(force=false){
   if(!owner||document.hidden||!navigator.onLine||!window.CasaAppUpdateCore||!window.fetch)return;
   if(releasePending)return releasePending;if(!force&&Date.now()-releaseAttempt<60000)return;releaseAttempt=Date.now();
   const token=epoch;publicationLabel.textContent='A verificar a versão publicada…';
   const task=(async()=>{try{
    const checker=window.CasaAppUpdateCore.create({current:appVersion,baseUrl:location.href,fetch:window.fetch.bind(window),navigate:()=>{}});
    const result=await checker.check();if(token!==epoch)return;
    publication={version:result.latest,checkedAt:Date.now()};publicationLabel.textContent='Última versão publicada · v'+result.latest;
   }catch{if(token!==epoch)return;publication=null;publicationLabel.textContent='Não foi possível confirmar a versão publicada.'}
   if(token===epoch)render()})();releasePending=task;
   try{await task}finally{if(releasePending===task)releasePending=null}
  }
  async function choose(row){
   if(requestBusy||!owner)return;requestBusy=true;render();const current=owner;
   try{const {data,error}=await getClient().rpc('casa_request_device_writer',{p_house:house,p_device:device.id,p_target:row.id,p_request:uuid()});if(current!==owner)return;if(error)throw error;if(data!=='pending')throw Error('Ainda não há histórico partilhado para transferir.');status.textContent='Pedido enviado. O emissor atual mantém-se até o destino confirmar. O pedido expira em 10 minutos.';}
   catch(e){if(current===owner)status.textContent=e.message||'Não foi possível pedir a transferência.'}
   finally{requestBusy=false;if(current===owner){await poll();render()}}
  }
  async function poll(){
   if(busy||!owner||document.hidden||!navigator.onLine)return;busy=true;const current=owner,token=epoch;
   try{
    const writer=getWriter(),ready=readiness();
    const args={p_house:house,p_device:device.id,p_name:device.name,p_writer:writer.key,p_ready:ready.ready,p_reason:ready.reason||''};
    let {data,error}=await getClient().rpc('casa_device_registry',{...args,p_version:version(appVersion)}),legacy=false;
    if(current!==owner||token!==epoch)return;
    if(['PGRST202','42883'].includes(error?.code)){legacy=true;({data,error}=await getClient().rpc('casa_device_registry',args))}
    if(current!==owner||token!==epoch)return;
    if(error){if(['PGRST202','42883'].includes(error.code))throw Error('É necessário instalar device-registry.sql no Supabase para ativar os dispositivos.');throw Error('Não foi possível consultar os dispositivos. A lista não confirma o estado atual.');}
    rows=data.devices||[];serverNow=data.serverNow;receivedAt=Date.now();request=data.request;
    if(request?.status==='accepted'&&request.target===device.id&&device.handled!==request.id){
     // Persist acknowledgement only after the history has been adopted successfully.
     await accept(writer.key);if(current!==owner||token!==epoch)return;device.handled=request.id;save();status.textContent='Este dispositivo confirmou a transferência e assumiu como emissor.';
    }else if(request?.status==='pending')status.textContent='Transferência pendente · aguarda a confirmação do dispositivo escolhido.';
    else if(request?.status==='accepted')status.textContent='Transferência confirmada pelo dispositivo escolhido.';
    else if(request?.status==='expired')status.textContent='O pedido expirou sem confirmação. O emissor não foi transferido.';
    else if(request?.status==='cancelled')status.textContent='Transferência cancelada.';
    else if(!request)status.textContent='Lista de dispositivos renovada.';
    if(legacy)status.textContent+=' Para receber as versões dos outros dispositivos, falta aplicar device-registry-version.sql no Supabase.';
    render();if(host.closest?.('dialog')?.open)void verifyPublication();
   }catch(e){if(current===owner&&token===epoch){rows=[];render();box.querySelector('h3').textContent='Dispositivos';status.textContent=e.message}}
   finally{busy=false}
  }
  function connect(){
   const next=getSession()?.user.id||null;if(next===owner)return;
   epoch++;owner=next;rows=[];request=null;publication=null;releasePending=null;releaseAttempt=0;publicationLabel.textContent='Versão publicada por verificar.';clearInterval(timer);box.hidden=!owner;if(!owner){device=null;list.replaceChildren();return}
   try{const saved=JSON.parse(storage.getItem(localKey())||'null');device=saved&&typeof saved.id==='string'&&typeof saved.name==='string'?saved:{id:uuid(),name:defaultName()};save();input.value=device.name;status.textContent='À espera da primeira comunicação…';timer=setInterval(()=>{if(serverNow)render();void poll()},30000);void poll()}
   catch{status.textContent='Não foi possível guardar a identificação neste navegador.'}
  }
  form.addEventListener('submit',e=>{e.preventDefault();if(!device)return;const name=input.value.trim().slice(0,60);if(!name)return;device.name=name;try{save();void poll()}catch{status.textContent='Não foi possível guardar o nome.'}});
  refresh.addEventListener('click',()=>{void poll();void verifyPublication(true)});
  cancel.addEventListener('click',async()=>{if(requestBusy||!request)return;requestBusy=true;const current=owner;try{const {error}=await getClient().rpc('casa_cancel_device_writer',{p_house:house,p_request:request.id});if(error)throw error}catch{if(current===owner)status.textContent='Não foi possível cancelar a transferência.'}finally{requestBusy=false;if(current===owner)void poll()}});
  window.addEventListener('remoteappupdatechange',()=>{if(serverNow&&rows.length)render()});
  for(const event of ['online','pageshow','focus'])window.addEventListener(event,()=>void poll());
  window.addEventListener('offline',()=>{publication=null;publicationLabel.textContent='Sem ligação para confirmar a versão publicada.';rows=[];render();box.querySelector('h3').textContent='Dispositivos';status.textContent='Sem ligação. Não é possível confirmar os dispositivos ativos.'});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void poll()});
  box.hidden=true;return {connect,refresh:async()=>{await Promise.all([poll(),verifyPublication()])},identity:()=>device?.id||null};
 }
 return {mount,active,version,versionLabel,releaseState};
});
