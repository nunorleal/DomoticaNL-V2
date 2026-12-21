(function(){
 'use strict';
 const settings=document.getElementById('settings-dialog'),list=settings?.querySelector('.settings-sections'),C=window.CasaAppUpdateCore;
 if(!list||!C)return;
 const current=document.querySelector('meta[name="application-version"]')?.content;
 if(!current)return;
 const house=document.querySelector('script[data-house]')?.dataset.house||'t2',preferenceKey='casa-device-app-update-'+house+'-v1';
 let minutes=30;try{const saved=localStorage.getItem(preferenceKey);if(saved!==null&&[0,15,30,60,360].includes(Number(saved)))minutes=Number(saved)}catch{}
 const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M4.4 8.4C8.4 1.3 18.4 1.2 21.2 10.3H23L19.6 15.4 16.2 10.3H18C16.3 4.9 8.8 4.3 4.4 8.4Z"/><path fill="currentColor" stroke="none" transform="rotate(180 12 12)" d="M4.4 8.4C8.4 1.3 18.4 1.2 21.2 10.3H23L19.6 15.4 16.2 10.3H18C16.3 4.9 8.8 4.3 4.4 8.4Z"/></svg>';
 const row=document.createElement('button');row.type='button';row.className='app-update-setting settings-row';row.innerHTML=icon+'<span><span>Procurar atualizações</span><small></small></span><span aria-hidden="true">›</span>';row.querySelector('small').textContent='Versão neste dispositivo · '+current;list.before(row);
 const dialog=document.createElement('dialog');dialog.className='popup app-update-dialog';dialog.setAttribute('aria-labelledby','app-update-title');
 dialog.innerHTML='<button type="button" class="app-update-close" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button><h2 id="app-update-title">Atualizações da app</h2><dl><div><dt>Neste dispositivo</dt><dd data-current></dd></div><div><dt>Versão publicada</dt><dd data-latest>—</dd></div></dl><p role="status" aria-live="polite"></p><p class="app-update-hint">Recarrega a app neste dispositivo, mantendo configurações, chaves, históricos e função de emissor ou recetor.</p><label class="app-update-auto">Atualização automática neste dispositivo<select data-auto-delay><option value="0">Desativada</option><option value="15">A cada 15 minutos</option><option value="30">A cada 30 minutos</option><option value="60">A cada hora</option><option value="360">A cada 6 horas</option></select></label><p class="app-update-hint" data-auto-status aria-live="polite"></p><div class="app-update-actions"><button type="button" class="secondary-action" data-check>Procurar novamente</button><button type="button" class="primary-action" data-install disabled>Atualizar app</button></div>';
 document.body.append(dialog);
 const currentNode=dialog.querySelector('[data-current]'),latest=dialog.querySelector('[data-latest]'),status=dialog.querySelector('[role=status]'),check=dialog.querySelector('[data-check]'),install=dialog.querySelector('[data-install]'),delay=dialog.querySelector('[data-auto-delay]'),autoStatus=dialog.querySelector('[data-auto-status]');currentNode.textContent=current;delay.value=String(minutes);
 let working=false,canInstall=false,lastActivity=Date.now(),auto,remoteBusy=false;
 function manualReason(){
  if(window.CasaShelly?.hasUnsavedChanges?.()||window.CasaShellySetup?.isDirty?.())return 'Guarda ou cancela as alterações Shelly antes de atualizar.';
  if(window.CasaShelly?.isBusy?.()||window.CasaCloudRead?.isBusy?.())return 'Aguarda que a operação Shelly em curso termine e tenta novamente.';
  return '';
 }
 function automaticReason(){
  if(remoteBusy)return 'Há um pedido remoto em curso.';
  if(!minutes)return 'A atualização automática está desativada.';
  if(document.hidden||!window.CasaMeteoBridge?.visible?.())return 'A atualização automática aguarda a MeteoNL.';
  if(document.querySelector('dialog[open]')||Date.now()-lastActivity<30000)return 'A atualização automática aguarda um período sem interação nem menus abertos.';
  return manualReason();
 }
 const control=C.create({current,baseUrl:location.href,fetch:window.fetch.bind(window),navigate:url=>location.replace(url),allowed:manualReason});
 async function search(){
  if(working)return null;working=true;canInstall=false;check.disabled=install.disabled=true;latest.textContent='—';status.textContent='A procurar a versão publicada…';
  try{const result=await control.check();latest.textContent=result.latest;canInstall=result.comparison>=0;
   install.textContent=result.comparison>0?'Atualizar para '+result.latest:'Recarregar app';
   status.textContent=result.comparison>0?'Está disponível uma atualização.':result.comparison===0?'Já tens a versão mais recente. Podes recarregá-la para renovar a página no iPhone.':'Este dispositivo tem uma versão mais recente do que a publicada.';
   row.querySelector('small').textContent=result.comparison>0?'Atualização disponível · '+result.latest:'Versão neste dispositivo · '+current;
   auto?.note(result);return result;
  }catch(error){status.textContent=error.message==='Failed to fetch'||error instanceof TypeError?'Não foi possível contactar o servidor. Verifica a ligação e tenta novamente.':error.message;throw error}
  finally{working=false;check.disabled=false;install.disabled=!canInstall}
 }
 async function apply(automatic=false,guard=()=>''){
  if(working||!canInstall)throw Error('Aguarda a verificação.');working=true;check.disabled=install.disabled=true;status.textContent='A confirmar a página publicada e a recarregar…';
  try{await control.apply(automatic?automaticReason:guard )}
  catch(error){status.textContent=error instanceof TypeError?'Não foi possível descarregar a atualização. A app atual mantém-se aberta.':error.message;throw error}
  finally{working=false;check.disabled=false;install.disabled=!canInstall}
 }
 auto=C.automatic({minutes:()=>minutes,visible:()=>!document.hidden&&navigator.onLine,ready:()=>!working&&!automaticReason(),check:search,apply:()=>apply(true),change(state){autoStatus.textContent=!state.minutes?'Desativada · apenas neste dispositivo.':state.pending?'Atualização pendente · será aplicada na MeteoNL quando não houver menus, interação recente ou operações em curso.':'Procura com a app visível e instala versões novas durante a MeteoNL, após 30 segundos sem interação. Preferência apenas deste dispositivo.';}});
 delay.addEventListener('change',()=>{const next=Number(delay.value);if(![0,15,30,60,360].includes(next))return;try{localStorage.setItem(preferenceKey,String(next));minutes=next;auto.reset()}catch{delay.value=String(minutes);autoStatus.textContent='Não foi possível guardar o intervalo neste dispositivo.'}});
 row.addEventListener('click',()=>{if(window.CasaDeviceLock&&!window.CasaDeviceLock.guard(()=>row.click()))return;if(window.CasaSettingsShell)CasaSettingsShell.open(dialog);else dialog.showModal();void search().catch(()=>{})});
 check.addEventListener('click',()=>void search().catch(()=>{}));
 install.addEventListener('click',()=>{if(!working&&canInstall)void apply().catch(()=>{})});
 dialog.querySelector('.app-update-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()});
 function remoteReason(){
  if(document.hidden||!navigator.onLine)return 'A aguardar que a app esteja visível e ligada à Internet.';
  if(document.querySelector('dialog[open]'))return 'Feche os menus para aplicar a atualização remota.';
  if(Date.now()-lastActivity<5000)return 'A aguardar cinco segundos sem interação.';
  return manualReason();
 }
 window.CasaAppUpdate={current,check:search,remoteReason,remoteReady:()=>!working&&!remoteReason(),remoteActive:value=>{remoteBusy=value},applyRemote:(guard=()=>'')=>apply(false,()=>remoteReason()||guard())};
 const touch=()=>{lastActivity=Date.now()};
 for(const event of ['pointerdown','touchstart','keydown','wheel','input'])document.addEventListener(event,touch,{capture:true,passive:true});
 const frames=new WeakSet();function attachFrames(){for(const frame of document.querySelectorAll('iframe')){if(frames.has(frame))continue;frames.add(frame);const bind=()=>{try{for(const event of ['pointerdown','touchstart','keydown','wheel','input'])frame.contentDocument?.addEventListener(event,touch,{capture:true,passive:true})}catch{}};frame.addEventListener('load',bind);bind()}}
 new MutationObserver(attachFrames).observe(document.body,{childList:true,subtree:true});attachFrames();
 for(const event of ['online','pageshow','focus'])window.addEventListener(event,()=>void auto.tick());
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){touch();void auto.tick()}});
 setInterval(()=>void auto.tick(),5000);auto.reset();
})();
