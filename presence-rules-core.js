/* Explicit presence rules. Unknown/stale occupancy never triggers a command. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CasaPresenceRulesCore=factory()})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const empty=()=>({version:1,enabled:false,rules:[]});
 function validate(value){
  const object=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k));
  if(!object(value,['version','enabled','rules'])||value.version!==1||typeof value.enabled!=='boolean'||!Array.isArray(value.rules)||value.rules.length>64)throw Error('Regras de presença inválidas.');
  const seen=new Set(),rules=value.rules.map(r=>{
   if(!object(r,['target','when','on'])||typeof r.target!=='string'||!r.target||r.target.length>600||/[\u0000-\u001f]/.test(r.target)||!['away','home'].includes(r.when)||typeof r.on!=='boolean')throw Error('Regra de presença inválida.');
   const key=r.target+'|'+r.when;if(seen.has(key))throw Error('Regra de presença repetida.');seen.add(key);return {target:r.target,when:r.when,on:r.on};
  });return {version:1,enabled:value.enabled,rules};
 }
 function occupancy(p,now=Date.now()){
  const age=now-Number(p?.checkedAt);if(!p?.emitter||!Number.isFinite(age)||age<0||age>180000||!Array.isArray(p.people)||p.people.length!==3)return null;
  if(p.people.some(v=>v?.state==='home'))return 'home';
  return p.people.every(v=>v?.state==='away')?'away':null;
 }
 function create({config,presence,devices,control,authorize,busy=()=>false,now=Date.now,changed=()=>{}}){
  let working=false,last=null,signature='',done=new Set(),message='',revision=0,reconcilePending=false;
  const tell=text=>{if(message!==text){message=text;changed()}};
  async function run(){
   if(working)return;
   const settings=validate(config()),key=JSON.stringify(settings);
   if(key!==signature){signature=key;done.clear()}
   if(!settings.enabled){last=null;done.clear();tell('Regras desativadas.');return}
   const state=occupancy(presence(),now());
   if(state===null){tell('À espera do emissor e de presenças atuais confirmadas.');return}
   if(state!==last){last=state;done.clear()}
   if(busy())return;
   const matches=settings.rules.filter(r=>r.when===state&&!done.has(r.target));
   if(!matches.length){tell(state==='away'?'Casa vazia · regras deste período concluídas.':'Há alguém em casa · regras deste período concluídas.');return}
   working=true;const turn=revision;
   try{
    for(const rule of matches){
     if(turn!==revision||JSON.stringify(validate(config()))!==key||occupancy(presence(),now())!==state||busy())return;
     const device=devices().find(d=>d.target===rule.target);if(!device){tell('Uma regra aguarda a associação original do Shelly.');continue}
     const current=control(device);if(!current?.canControl||current.pending||current.busy||typeof current.on!=='boolean'){tell('À espera de uma leitura atual de '+device.name+'.');continue}
     if(current.on===rule.on){done.add(rule.target);continue}
     try{if(!await authorize())return}catch{tell('À espera da confirmação do emissor.');return}
     if(turn!==revision||JSON.stringify(validate(config()))!==key||occupancy(presence(),now())!==state||busy())return;
     const latest=devices().find(d=>d.target===rule.target),ready=latest&&control(latest);
     if(!ready?.canControl||ready.pending||ready.busy||typeof ready.on!=='boolean')return;
     if(ready.on===rule.on){done.add(rule.target);continue}
     tell((rule.on?'A ligar ':'A desligar ')+device.name+'…');
     try{const result=await ready.command(rule.on);if(turn!==revision)return;if(result?.deferred){tell('À espera de disponibilidade do Shelly de '+device.name+'.');continue}done.add(rule.target);tell(result?.accepted===false?'Não foi possível confirmar '+device.name+'. Sem repetição automática neste período.':'Pedido enviado a '+device.name+'. Sem repetição automática neste período.')}catch{if(turn!==revision)return;done.add(rule.target);tell('Não foi possível confirmar '+device.name+'. Sem repetição automática neste período.')}
    }
   }finally{working=false;changed();if(reconcilePending){reconcilePending=false;void run()}}
  }
  function reconcile(){revision++;done.clear();if(working){reconcilePending=true;return}return run()}
  return {run,reconcile,message:()=>message,busy:()=>working};
 }
 return {empty,validate,occupancy,create};
});
