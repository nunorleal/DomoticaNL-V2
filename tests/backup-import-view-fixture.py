from pathlib import Path
import sys,json,re
src=Path(__file__).resolve().parents[1];out=Path(sys.argv[1]);actual=src
index=(src/'index.html').read_text();i=index.index('class="backup-settings"');a=index.rfind('<section',0,i);end=index.index('</section>',i)+10
markup=index[a:end];t2='data-house="t2"' in index
css=''.join((actual/f).read_text() for f in ['style.css','settings-display.css','backup-supabase.css'])+(src/'backup-view.css').read_text()
html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'\n#settings-dialog{width:min(600px,94vw);max-height:92vh;padding:20px;box-sizing:border-box;overflow:auto}body{background:#344f58}</style><dialog id="settings-dialog">'+markup+'</dialog>'
html+='''<script>window.errors=[];addEventListener('error',e=>errors.push(e.message));const storage=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}});window.CasaBackupSupabase={clear(){}};window.CasaBackup={MAX_BYTES:8*1024*1024,credentials:v=>v.shellyCredentials,parse:JSON.parse,prepareImport:(_s,v)=>({backup:v}),describe:()=>"conteúdo de teste"};window.CasaBackupCore={validate:v=>v};</script>'''
html+='<script>'+(src/'backup.js').read_text()+'</script><script>'+(src/'backup-view.js').read_text()+'</script>'
check=r'''
window.checkPromise=(async()=>{
const $=id=>document.getElementById(id),assert=(v,m)=>{if(!v)throw Error(m)},frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),visible=e=>e.getClientRects().length>0&&!e.closest('details:not([open])');
const input=$('backup-file'),group=document.querySelector('.backup-settings');let selected;
Object.defineProperty(input,'files',{get:()=>selected?[selected]:[]});
async function choose(encrypted){const value={data:T2?{'casa-nl-room-layout-v1':{},'casa-nl-environment-v1':{city:null}}:{roomNames:{}},...(encrypted&&T2?{supabaseCredentials:{encrypted:{}}}:{})};if(encrypted&&!T2)value.data.supabaseCredentials={encrypted:{}};selected={size:1234,name:encrypted?'backup-protegido.json':'backup-sem-password.json',text:async()=>JSON.stringify(value)};input.dispatchEvent(new Event('change'));await frame();}
$('settings-dialog').showModal();$('backup-include-cloud-key').checked=true;$('backup-include-cloud-key').dispatchEvent(new Event('change'));$('backup-password').value='FAKE-export-only';$('backup-password-confirm').value='FAKE-export-only';
assert(visible($('backup-password')),'export field initially visible');
await choose(true);
assert(group.dataset.backupMode==='import','preview selects import mode');
for(const id of ['backup-password','backup-password-confirm','backup-include-cloud-key','export-data','import-data'])assert(!visible($(id)),'export-only control hidden '+id);
assert(visible($('backup-import-password')),'only import password shown');
assert(visible($('confirm-import'))&&visible($('cancel-import')),'restore and cancel remain available');
const options=group.querySelector('.backup-import-options');assert(!options.open&&!visible($('backup-summary')),'summary and optional restore settings collapsed');
options.open=true;await frame();assert(visible($('backup-restore-cloud-key'))&&visible($('backup-summary')),'advanced settings remain accessible');
$('backup-restore-cloud-key').checked=false;$('backup-restore-cloud-key').dispatchEvent(new Event('change'));await frame();assert(!visible($('backup-import-password')),'optional skip credentials still works');
$('cancel-import').click();await frame();assert(group.dataset.backupMode==='export'&&visible($('backup-password'))&&$('backup-password').value==='','cancel restores export UI and clears passwords');assert($('backup-include-cloud-key').checked,'export preference preserved');
await choose(false);assert(!visible($('backup-import-password'))&&!visible($('backup-password')),'unencrypted backup asks for neither password');
$('cancel-import').click();await frame();await choose(true);await frame();
const b=$('confirm-import').getBoundingClientRect();assert(b.bottom<innerHeight&&b.right<=innerWidth,'compact restore actions fit viewport');
assert(errors.length===0,'no JS errors '+errors.join(';'));
return JSON.stringify({house:T2?'t2':'condados',onlyImportPassword:true,unencryptedNeedsNoPassword:true,advancedCollapsed:true,cancelRestoresExport:true,compact:true});
})();
'''
html+='<script>'+check.replace('T2',str(t2).lower())+'</script>';out.write_text(html)
