from pathlib import Path
import sys
src=Path(__file__).resolve().parents[1];out=Path(sys.argv[1])
check=r'''
window.checkPromise=(async()=>{
const assert=(ok,text)=>{if(!ok)throw Error(text)}, access=window.CasaHistorySyncAccess;
const plain={server:'https://xnxkezilascdouyueukm.supabase.co',email:'fixture@example.invalid',password:'FAKE-SUPABASE-ONLY'},pass='FAKE-BACKUP-ONLY';
let memory=plain,account=plain.email;
access.credentials=()=>memory;access.email=()=>account;
const code=document.createElement('script');code.textContent=HELPER;document.body.append(code);
const api=CasaBackupSupabase,group=document.querySelector('fieldset'),manual=group.querySelector('details'),status=group.querySelector('[role=status]'),email=document.querySelector('#backup-supabase-email'),secret=document.querySelector('#backup-supabase-password'),old=document.querySelector('#backup-supabase-previous-password'),unlock=old.parentElement.parentElement;
assert(!manual.open,'available credentials must not request account/password');
assert(status.textContent.includes('automaticamente'),'automatic inclusion explained');
assert(JSON.stringify(await api.credentials(pass))===JSON.stringify(plain),'reuse memory without another password');
const encrypted=await CasaBackupCrypto.encryptSupabase(plain,pass);
assert(api.remember(encrypted),'encrypted access saved after export');
assert(!localStorage.getItem(access.storageKey).includes(plain.password),'no plaintext persisted');
assert(!localStorage.getItem(access.storageKey).includes(pass),'no backup password persisted');
memory=null;api.clear();
assert(!manual.open,'saved encrypted login keeps account/password collapsed');
assert(JSON.stringify(await api.credentials(pass))===JSON.stringify(plain),'same backup password reuses encrypted login after memory lost');
let failed=false;try{await api.credentials('NEW-BACKUP-PASSWORD')}catch{failed=true}
assert(failed&&!unlock.hidden&&!manual.open,'rotation requests previous backup password, not account');
old.value=pass;assert(JSON.stringify(await api.credentials('NEW-BACKUP-PASSWORD'))===JSON.stringify(plain),'old backup password unlocks for rotation');
const rotated=await CasaBackupCrypto.encryptSupabase(plain,'NEW-BACKUP-PASSWORD');api.remember(rotated);api.clear();
assert(old.value===''&&secret.value===''&&unlock.hidden,'secret fields cleared');
assert(JSON.stringify(await api.credentials('NEW-BACKUP-PASSWORD'))===JSON.stringify(plain),'new envelope replaces old encrypted access');
localStorage.removeItem(access.storageKey);api.clear();assert(manual.open,'session without password clearly requests one-time access');
secret.value=plain.password;assert(JSON.stringify(await api.credentials(pass))===JSON.stringify(plain),'manual fallback retained');
api.remember(encrypted);api.clear();assert(!manual.open,'later backups no longer request account/password');
email.value='other@example.invalid';failed=false;try{await api.credentials(pass)}catch{failed=true}
assert(failed&&manual.open,'different account never receives previous credentials');
account='other@example.invalid';email.value=plain.email;
assert(!api.remember(encrypted),'do not overwrite encrypted access for another authenticated account');
assert(errors.length===0,'no JS errors');
return JSON.stringify({automaticMemory:true,automaticEncrypted:true,passwordRotation:true,oneTimeFallback:true,noPlaintext:true,accountIsolation:true});
})();
'''
html='''<!doctype html><meta charset="utf-8"><style>body{font-family:system-ui;max-width:500px;margin:20px}</style><input id="backup-include-cloud-key" type="checkbox" checked><section id="backup-encryption-fields"></section><script>window.errors=[];addEventListener('error',e=>errors.push(e.message));const values=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}});window.CasaHistorySyncAccess={storageKey:'fixture-backup-login'};</script>'''
import json
html+='<style>'+(src/'backup-supabase.css').read_text()+'</style><script>'+(src/'backup-crypto.js').read_text()+'</script><script>'+check.replace('HELPER',json.dumps((src/'backup-supabase.js').read_text()))+'</script>'
out.write_text(html)
