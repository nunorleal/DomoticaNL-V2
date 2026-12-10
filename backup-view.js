/* Keep import focused on the selected file; preserve the existing restore controls. */
(function(){
 'use strict';
 const group=document.querySelector('.backup-settings'),preview=document.getElementById('backup-preview');
 if(!group||!preview)return;
 const encryption=document.getElementById('backup-encryption-fields');
 const include=document.getElementById('backup-include-cloud-key').closest('label');
 for(const element of [group.querySelector(':scope > p'),include,encryption,group.querySelector(':scope > .backup-actions')])element?.classList.add('backup-export-only');
 const options=document.createElement('details');options.className='backup-import-options';
 const summary=document.createElement('summary');summary.textContent='Opções e conteúdo do backup';options.append(summary);
 const decryption=document.getElementById('backup-decryption-fields'),actions=preview.querySelector('.backup-actions');
 for(const child of [...preview.children]){
  if(child===decryption||child===actions)continue;
  if(child.tagName==='H4'){child.hidden=true;continue;}
  options.append(child);
 }
 const file=document.createElement('p');file.className='backup-import-file';
 preview.prepend(file,decryption);preview.insertBefore(options,actions);
 const paint=()=>{
  const importing=!preview.hidden;
  group.dataset.backupMode=importing?'import':'export';
  file.textContent=document.getElementById('backup-file').files?.[0]?.name||'Cópia selecionada';
  if(!importing)options.open=false;
 };
 new MutationObserver(paint).observe(preview,{attributes:true,attributeFilter:['hidden']});
 paint();
})();
