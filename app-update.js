(function(){
 'use strict';
 const settings=document.getElementById('settings-dialog'),list=settings?.querySelector('.settings-sections'),C=window.CasaAppUpdateCore;
 if(!list||!C)return;
 const current=document.querySelector('meta[name="application-version"]')?.content;
 if(!current)return;
 const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 7a7 7 0 0 1 11.6-1L20 9M4 15l2.3 3A7 7 0 0 0 17.9 17"/></svg>';
 const row=document.createElement('button');row.type='button';row.className='app-update-setting settings-row';row.innerHTML=icon+'<span><span>Procurar atualizações</span><small></small></span><span aria-hidden="true">›</span>';row.querySelector('small').textContent='Versão neste dispositivo · '+current;list.before(row);
 const dialog=document.createElement('dialog');dialog.className='popup app-update-dialog';dialog.setAttribute('aria-labelledby','app-update-title');
 dialog.innerHTML='<button type="button" class="app-update-close" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button><h2 id="app-update-title">Atualizações da app</h2><dl><div><dt>Neste dispositivo</dt><dd data-current></dd></div><div><dt>Versão publicada</dt><dd data-latest>—</dd></div></dl><p role="status" aria-live="polite"></p><p class="app-update-hint">Recarrega a app neste dispositivo, mantendo configurações, chaves, históricos e função de emissor ou recetor.</p><div class="app-update-actions"><button type="button" class="secondary-action" data-check>Procurar novamente</button><button type="button" class="primary-action" data-install disabled>Atualizar app</button></div>';
 document.body.append(dialog);
 const currentNode=dialog.querySelector('[data-current]'),latest=dialog.querySelector('[data-latest]'),status=dialog.querySelector('[role=status]'),check=dialog.querySelector('[data-check]'),install=dialog.querySelector('[data-install]');currentNode.textContent=current;
 const control=C.create({current,baseUrl:location.href,fetch:window.fetch.bind(window),navigate:url=>location.replace(url),allowed(){
  if(window.CasaShelly?.hasUnsavedChanges?.()||window.CasaShellySetup?.isDirty?.())return 'Guarda ou cancela as alterações Shelly antes de atualizar.';
  if(window.CasaShelly?.isBusy?.()||window.CasaCloudRead?.isBusy?.())return 'Aguarda que a operação Shelly em curso termine e tenta novamente.';
  return '';
 }});
 let working=false,canInstall=false;
 async function search(){
  if(working)return;working=true;canInstall=false;check.disabled=install.disabled=true;latest.textContent='—';status.textContent='A procurar a versão publicada…';
  try{const result=await control.check();latest.textContent=result.latest;canInstall=result.comparison>=0;
   install.textContent=result.comparison>0?'Atualizar para '+result.latest:'Recarregar app';
   status.textContent=result.comparison>0?'Está disponível uma atualização.':result.comparison===0?'Já tens a versão mais recente. Podes recarregá-la para renovar a página no iPhone.':'Este dispositivo tem uma versão mais recente do que a publicada.';
   row.querySelector('small').textContent=result.comparison>0?'Atualização disponível · '+result.latest:'Versão neste dispositivo · '+current;
  }catch(error){status.textContent=error.message==='Failed to fetch'||error instanceof TypeError?'Não foi possível contactar o servidor. Verifica a ligação e tenta novamente.':error.message}
  finally{working=false;check.disabled=false;install.disabled=!canInstall}
 }
 row.addEventListener('click',()=>{if(window.CasaDeviceLock&&!window.CasaDeviceLock.guard(()=>row.click()))return;if(window.CasaSettingsShell)CasaSettingsShell.open(dialog);else dialog.showModal();void search()});
 check.addEventListener('click',()=>void search());
 install.addEventListener('click',async()=>{if(working||!canInstall)return;working=true;check.disabled=install.disabled=true;status.textContent='A confirmar a página publicada e a recarregar…';try{await control.apply()}catch(error){status.textContent=error instanceof TypeError?'Não foi possível descarregar a atualização. A app atual mantém-se aberta.':error.message}finally{working=false;check.disabled=false;install.disabled=!canInstall}});
 dialog.querySelector('.app-update-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()});
})();
