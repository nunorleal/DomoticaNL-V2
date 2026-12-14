/* Optional local privacy lock. No account credentials or shared preferences. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CasaDeviceLockCore=factory()})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const iterations=600000;
 const encode=bytes=>btoa(String.fromCharCode(...bytes));
 const decode=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
 function valid(value){
  if(!value||value.v!==1||typeof value.enabled!=='boolean'||typeof value.locked!=='boolean'||typeof value.salt!=='string'||typeof value.hash!=='string')throw Error('Configuração do bloqueio inválida.');
  if(!/^[A-Za-z0-9+/]{22}==$/.test(value.salt)||!/^[A-Za-z0-9+/]{43}=$/.test(value.hash))throw Error('Configuração do bloqueio inválida.');
  return {v:1,enabled:value.enabled,locked:value.enabled&&value.locked,salt:value.salt,hash:value.hash};
 }
 async function derive(password,salt,api){
  if(!api?.subtle||!api?.getRandomValues)throw Error('Este navegador não permite proteger a palavra-passe. Abre a app por HTTPS.');
  const key=await api.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  return new Uint8Array(await api.subtle.deriveBits({name:'PBKDF2',salt,iterations,hash:'SHA-256'},key,256));
 }
 async function matches(password,value,api){const result=await derive(password,decode(value.salt),api),expected=decode(value.hash);let diff=result.length^expected.length;for(let i=0;i<result.length;i++)diff|=result[i]^expected[i];return diff===0}
 function create({storage,key,crypto:api=globalThis.crypto}){
  let value=null;
  function read(){const raw=storage.getItem(key);value=raw===null?null:valid(JSON.parse(raw));return snapshot()}
  function write(next){storage.setItem(key,JSON.stringify(next));value=next}
  function snapshot(){return {enabled:value?.enabled===true,locked:value?.enabled===true&&value.locked,configured:!!value}}
  function unchanged(before){if(storage.getItem(key)!==before)throw Error('O bloqueio foi alterado noutra janela. Tenta novamente.')}
  async function configure({enabled,password='',currentPassword=''}){
   read();const before=storage.getItem(key),previous=value;
   if(previous?.enabled&&!await matches(currentPassword,previous,api))throw Error('A palavra-passe atual está incorreta.');
   let next=previous;
   if(enabled&&(!previous?.enabled||password)){
    if(password.length<4||password.length>256)throw Error('Escolhe uma palavra-passe com 4 a 256 caracteres.');
    if(!api?.subtle||!api?.getRandomValues)throw Error('Este navegador não permite proteger a palavra-passe. Abre a app por HTTPS.');
    const salt=api.getRandomValues(new Uint8Array(16)),hash=await derive(password,salt,api);
    next={v:1,enabled:true,locked:false,salt:encode(salt),hash:encode(hash)};
   }
   if(enabled&&!next)throw Error('Define a palavra-passe deste dispositivo.');
   unchanged(before);
   if(next)write({...next,enabled:!!enabled,locked:false});
   return snapshot();
  }
  function arm(){read();if(value?.enabled&&!value.locked){value={...value,locked:true};storage.setItem(key,JSON.stringify(value))}return snapshot().locked}
  async function unlock(password,isCurrent=()=>true){read();if(!snapshot().locked)return true;const before=storage.getItem(key),previous=value;if(!await matches(password,previous,api)||!isCurrent())return false;unchanged(before);write({...previous,locked:false});return true}
  read();return {read,snapshot,configure,arm,unlock};
 }
 return {create,valid};
});
