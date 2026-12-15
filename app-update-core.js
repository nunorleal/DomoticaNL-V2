/* Same-origin manual and idle automatic updates. Never clears storage or changes device roles. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CasaAppUpdateCore=factory()})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 function version(value){if(typeof value!=='string'||value.length>28||!/^\d{1,4}(?:\.\d{1,6}){1,3}$/.test(value))throw Error('A versão publicada não é válida. Tenta novamente mais tarde.');return value}
 function compare(a,b){const x=version(a).split('.').map(Number),y=version(b).split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return Math.sign(d)}return 0}
 function htmlVersion(html){
  const metas=String(html).match(/<meta\b[^>]*>/gi)||[];
  for(const meta of metas)if(/\bname\s*=\s*["']application-version["']/i.test(meta)){const value=meta.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1];return version(value)}
  throw Error('Não foi possível confirmar a versão da página. Tenta procurar novamente.');
 }
 function create({current,baseUrl,fetch:fetcher,navigate,allowed=()=>'',now=Date.now,timeoutMs=12000}){
  version(current);const base=new URL(baseUrl);let latest=null,busy=false;
  function supported(){if(!['http:','https:'].includes(base.protocol))throw Error('Abre a versão publicada por HTTPS para procurar atualizações. Um ficheiro HTML local tem de ser substituído pelo ficheiro atualizado.')}
  function fresh(path){const url=path?new URL(path,base):new URL(base);url.hash='';url.searchParams.set('_casa_update',String(now()));return url}
  async function get(url){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
   try{const response=await fetcher(url.href,{cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});if(!response.ok)throw Error('Não foi possível consultar a versão publicada. Verifica a ligação e tenta novamente.');return await response.text()}
   catch(error){if(error.name==='AbortError')throw Error('O servidor demorou a responder. Tenta novamente.');throw error}
   finally{clearTimeout(timer)}
  }
  async function check(){
   if(busy)throw Error('Já está em curso uma verificação.');busy=true;latest=null;
   try{supported();let data;try{data=JSON.parse(await get(fresh('version.json')))}catch(error){if(error instanceof SyntaxError)throw Error('A resposta do servidor não contém uma versão válida.');throw error}latest=version(data?.version);return {current,latest,comparison:compare(latest,current)}}
   finally{busy=false}
  }
  async function apply(guard=()=>''){
   if(busy)throw Error('Aguarda o fim da verificação.');if(!latest)throw Error('Procura atualizações primeiro.');if(compare(latest,current)<0)throw Error('A versão publicada é anterior à deste dispositivo. A app não foi recarregada.');
   const reason=allowed()||guard();if(reason)throw Error(reason);busy=true;
   try{supported();const url=fresh();url.searchParams.set('_casa_version',latest);const html=await get(url);if(htmlVersion(html)!==latest){latest=null;throw Error('A publicação ainda está a concluir ou mudou entretanto. Procura atualizações novamente.')}const blocked=allowed()||guard();if(blocked)throw Error(blocked);navigate(url.href);return true}
   finally{busy=false}
  }
  return {check,apply};
 }
 function automatic({minutes,visible,ready,check,apply,now=Date.now,change=()=>{}}){
  let busy=false,pending=false,next=now()+minutes()*60000;
  const snapshot=()=>({busy,pending,minutes:minutes(),next});
  const emit=()=>change(snapshot());
  function reset(){pending=false;next=now()+minutes()*60000;emit()}
  function note(result){if(result){pending=result.comparison>0;emit()}}
  async function tick(){
   if(busy||!minutes()||!visible())return;
   if(!pending&&now()<next)return;
   busy=true;emit();
   try{
    if(!pending){const result=await check();next=now()+minutes()*60000;note(result)}
    if(pending&&minutes()&&visible()&&ready()){await apply();pending=false}
   }catch{pending=false;next=now()+60000}
   finally{busy=false;emit()}
  }
  return {tick,reset,note,snapshot};
 }
 return {version,compare,htmlVersion,create,automatic};
});
