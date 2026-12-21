/* One owner-scoped update request; downloads remain controlled by the local updater. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./app-update-core.js'));else root.CasaRemoteAppUpdateCore=factory(root.CasaAppUpdateCore)})(typeof window==='undefined'?globalThis:window,function(V){
 'use strict';const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
 function valid(r,now){return !!r&&uuid.test(r.request_id)&&Number.isFinite(Date.parse(r.expires_at))&&Date.parse(r.expires_at)>now}
 function create({current,storage,key,visible,allowed,check,apply,report,now=Date.now}){
  let request=null,busy=false,retryAt=0,lastReport='',queued=null,navigating=false;
  function read(){try{return JSON.parse(storage.getItem(key)||'null')}catch{return null}}
  function save(record){storage.setItem(key,JSON.stringify(record))}
  async function tell(status,message){const value=request?.request_id+'|'+status+'|'+message;if(value===lastReport)return;try{let timer;try{await Promise.race([report(request,status,message),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Report timeout')),5000)})]);lastReport=value}finally{clearTimeout(timer)}}catch{}}
  function offer(next){if(!valid(next,now()))return;if(busy){queued=next;return}if(next.request_id!==request?.request_id){request=next;retryAt=0;lastReport='';navigating=false}}
  async function tick(){
   if(busy||navigating||!valid(request,now())||!visible()||now()<retryAt)return;
   busy=true;
   try{
    const saved=read();
    if(saved?.requestId===request.request_id&&['complete','reloading'].includes(saved.phase)){
     const reached=!saved.target||V.compare(current,saved.target)>=0;
     await tell(reached?'current':'error',reached?'Pedido remoto concluído · v'+current:'A recarga não aplicou a versão esperada. Envie um novo pedido.');
     if(saved.phase!=='complete')save({...saved,phase:'complete'});return;
    }
    const reason=allowed();if(reason){await tell('waiting',reason);return}
    await tell('checking','A procurar a versão publicada.');
    const beforeCheck=allowed();if(beforeCheck){await tell('waiting',beforeCheck);return}
    const result=await check();if(!result)throw Error('Updater busy');
    if(result.comparison<=0){save({requestId:request.request_id,phase:'complete',target:current});await tell('current',(result.comparison===0?'Versão publicada confirmada · v':'Versão local superior à publicada · v')+current);return}
    const blocked=allowed();if(blocked){await tell('waiting',blocked);return}
    save({requestId:request.request_id,phase:'reloading',target:result.latest});
    await tell('reloading','A atualizar para '+result.latest+'.');
    // apply() rechecks local guards before and after the published HTML download.
    await apply(request);navigating=true;
   }catch{
    try{if(request)save({requestId:request.request_id,phase:'retry'})}catch{}
    await tell('error','Não foi possível aplicar a atualização. Nova tentativa dentro de um minuto.');retryAt=now()+60000;
   }finally{busy=false;if(queued){const next=queued;queued=null;offer(next)}}
  }
  return {offer,tick,busy:()=>busy};
 }
 return {create,valid};
});
