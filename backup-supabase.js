/* Optional Supabase login in password-protected portable backups. */
(function(){
 'use strict';
 const host=document.getElementById('backup-encryption-fields');
 const group=document.createElement('fieldset');group.className='backup-supabase-fields';
 group.innerHTML='<legend>Acesso Supabase</legend><p data-backup-access-status role="status"></p><details data-backup-access-manual><summary>Introduzir ou alterar o acesso Supabase</summary><p>Preencha apenas se o acesso não estiver disponível neste dispositivo ou se quiser usar outra conta.</p><label>Email Supabase<input id="backup-supabase-email" type="email" autocomplete="username"></label><label>Palavra-passe Supabase<input id="backup-supabase-password" type="password" autocomplete="current-password" maxlength="4096"></label></details><div data-backup-access-unlock hidden><label>Palavra-passe do backup anterior<input id="backup-supabase-previous-password" type="password" autocomplete="off" maxlength="1024"></label><p>O acesso guardado está protegido por outra palavra-passe de backup. Use-a aqui para voltar a encriptar o acesso com a nova palavra-passe.</p></div>';
 host.append(group);
 const email=document.getElementById('backup-supabase-email'),secret=document.getElementById('backup-supabase-password'),previous=document.getElementById('backup-supabase-previous-password');
 const message=group.querySelector('[data-backup-access-status]'),manual=group.querySelector('details'),unlock=group.querySelector('[data-backup-access-unlock]');
 let mode='';
 function saved(){try{return JSON.parse(localStorage.getItem(window.CasaHistorySyncAccess?.storageKey)||'null')}catch{return null}}
 function fill(){
  const access=window.CasaHistorySyncAccess;
  if(!email.value)email.value=access?.email()||'';
  const next=access?.credentials()?'memory':saved()?'saved':'missing';
  if(next!==mode){manual.open=next==='missing';mode=next;}
  message.textContent=next==='memory'?'O acesso Supabase já está disponível e será incluído automaticamente, encriptado com a palavra-passe do backup.':next==='saved'?'O acesso Supabase guardado será recuperado automaticamente com a palavra-passe do backup. Não precisa de repetir a palavra-passe Supabase.':'Neste dispositivo existe apenas a sessão, sem a palavra-passe Supabase disponível para exportação. Introduza-a uma vez abaixo; ficará guardada encriptada com a palavra-passe do backup.';
 }
 document.getElementById('backup-include-cloud-key').addEventListener('change',fill);
 document.addEventListener('click',event=>{if(!group.contains(event.target))fill()});
 async function credentials(password){
  fill();const access=window.CasaHistorySyncAccess,memory=access?.credentials();
  if(secret.value)return window.CasaBackupCrypto.supabaseConfig({server:'https://xnxkezilascdouyueukm.supabase.co',email:email.value.trim(),password:secret.value});
  if(memory&&(!email.value||email.value.trim()===memory.email))return memory;
  const encrypted=saved();
  if(encrypted){
   let plain;
   try{plain=await window.CasaBackupCrypto.decryptSupabase(encrypted,previous.value||password)}catch{
    unlock.hidden=false;
    throw Error('Para recuperar o acesso Supabase guardado, indique a palavra-passe do backup anterior no campo apresentado. Também pode introduzir o acesso Supabase na opção alternativa.');
   }
   if(email.value.trim()&&email.value.trim()!==plain.email){manual.open=true;throw Error('O email indicado é de outra conta. Introduza o respetivo acesso Supabase na opção alternativa.');}
   return plain;
  }
  if(email.value.trim()){manual.open=true;throw Error('A sessão não contém a palavra-passe Supabase. Introduza-a uma vez na opção de acesso para a incluir encriptada no backup.');}
  return null;
 }
 function remember(encrypted){
  const access=window.CasaHistorySyncAccess;
  // Keep the same authenticated account and store only its encrypted envelope.
  if(!encrypted||!access?.storageKey||!access.email()||email.value.trim()!==access.email())return false;
  try{localStorage.setItem(access.storageKey,JSON.stringify(window.CasaBackupCrypto.validateSupabase(encrypted)));fill();return true}catch{return false}
 }
 function clear(){secret.value='';previous.value='';unlock.hidden=true;fill()}
 window.CasaBackupSupabase={credentials,remember,clear};fill();
})();
