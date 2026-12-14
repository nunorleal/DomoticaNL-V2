(function(){
 'use strict';
 const root=document.getElementById('settings-dialog'),list=root?.querySelector('.settings-sections');
 if(!root||!list||!window.CasaDeviceLockCore)return;
 const house=document.querySelector('script[data-house]')?.dataset.house||'t2',key='casa-device-lock-'+house+'-v1';
 let control;try{control=CasaDeviceLockCore.create({storage:localStorage,key})}catch{return}
 const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg>';
 const row=document.createElement('button');row.type='button';row.className='device-lock-setting settings-row';row.innerHTML=icon+'<span><span>Palavra-passe ao regressar à planta</span><small></small></span><span aria-hidden="true">›</span>';list.before(row);
 const settings=document.createElement('dialog');settings.className='popup device-lock-dialog';settings.setAttribute('aria-labelledby','device-lock-settings-title');
 settings.innerHTML='<button type="button" class="device-lock-close" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button><h2 id="device-lock-settings-title">Bloqueio deste dispositivo</h2><p>Ao abrir a MeteoNL por inatividade, será pedida a palavra-passe para regressar à planta. Usa o tempo definido em MeteoNL → Abrir após inatividade.</p><form><label class="device-lock-check"><input name="enabled" type="checkbox"> Ativar neste dispositivo</label><label data-current>Palavra-passe atual<input name="current" type="password" autocomplete="current-password" maxlength="256"></label><label>Nova palavra-passe<input name="password" type="password" autocomplete="new-password" minlength="4" maxlength="256"></label><label>Repetir nova palavra-passe<input name="repeat" type="password" autocomplete="new-password" maxlength="256"></label><p class="device-lock-hint">Com o bloqueio ativo, deixa os campos da nova palavra-passe vazios para manter a atual. Esta opção pertence apenas a este dispositivo e não é incluída no JSON nem sincronizada.</p><p role="status" aria-live="polite"></p><button class="primary-action" type="submit">Guardar</button></form>';
 const unlock=document.createElement('dialog');unlock.className='popup device-lock-dialog device-lock-unlock';unlock.setAttribute('aria-labelledby','device-unlock-title');
 unlock.innerHTML='<button type="button" class="device-lock-close" aria-label="Cancelar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button><h2 id="device-unlock-title">Desbloquear a planta</h2><p>Introduz a palavra-passe deste dispositivo.</p><form><label>Palavra-passe<input type="password" autocomplete="current-password" required maxlength="256"></label><p role="status" aria-live="polite"></p><button class="primary-action" type="submit">Desbloquear</button></form>';
 document.body.append(settings,unlock);
 const form=settings.querySelector('form'),enabled=form.elements.enabled,current=form.elements.current,password=form.elements.password,repeat=form.elements.repeat,status=form.querySelector('[role=status]'),unlockForm=unlock.querySelector('form'),entry=unlock.querySelector('input'),message=unlock.querySelector('[role=status]');
 let pending=null,checking=false,saving=false,attempt=0;
 function paint(){const state=control.snapshot();row.querySelector('small').textContent=state.enabled?'Ativo · apenas neste dispositivo':'Desativado · apenas neste dispositivo';document.documentElement.classList.toggle('device-privacy-locked',state.locked)}
 function openSettings(){if(!guard(openSettings))return;form.reset();enabled.checked=control.snapshot().enabled;settings.querySelector('[data-current]').hidden=!control.snapshot().enabled;status.textContent='';if(window.CasaSettingsShell)CasaSettingsShell.open(settings);else settings.showModal()}
 row.addEventListener('click',openSettings);
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(saving)return;
  if(password.value!==repeat.value){status.textContent='As novas palavras-passe não coincidem.';return}
  saving=true;form.querySelector('button').disabled=true;
  try{await control.configure({enabled:enabled.checked,password:password.value,currentPassword:current.value});form.reset();paint();settings.close()}
  catch(error){status.textContent=error.message}
  finally{saving=false;form.querySelector('button').disabled=false;current.value=password.value=repeat.value=''}
 });
 function guard(action){
  if(!control.snapshot().locked)return true;
  if(!unlock.open){pending=action;entry.value='';message.textContent='';unlock.showModal();entry.focus()}
  return false;
 }
 unlockForm.addEventListener('submit',async e=>{
  e.preventDefault();if(checking)return;checking=true;const token=attempt;const button=unlockForm.querySelector('button');button.disabled=true;
  try{if(!await control.unlock(entry.value,()=>unlock.open&&token===attempt)){message.textContent='Palavra-passe incorreta.';return}const action=pending;pending=null;paint();unlock.close();action?.()}
  catch(error){message.textContent=error.message}
  finally{checking=false;button.disabled=false;entry.value='';if(unlock.open)entry.focus()}
 });
 for(const dialog of [settings,unlock]){
  const blocked=()=>dialog===unlock?checking:saving;
  dialog.querySelector('.device-lock-close').addEventListener('click',()=>{if(!blocked())dialog.close()});
  dialog.addEventListener('cancel',e=>{if(blocked())e.preventDefault()});
  dialog.addEventListener('click',e=>{if(e.target!==dialog||blocked())return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()});
  dialog.addEventListener('close',()=>{dialog.querySelectorAll('input[type=password]').forEach(x=>x.value='');if(dialog===unlock){pending=null;attempt++}});
 }
 function arm(){try{control.arm();paint()}catch{message.textContent='Não foi possível guardar o bloqueio neste navegador.'}}
 window.CasaDeviceLock={guard,arm,locked:()=>control.snapshot().locked};
 window.addEventListener('storage',e=>{if(e.key!==key)return;try{control.read();paint();if(control.snapshot().locked)window.CasaMeteoBridge?.open()}catch{}});
 paint();if(control.snapshot().locked)window.CasaMeteoBridge?.open();
})();
