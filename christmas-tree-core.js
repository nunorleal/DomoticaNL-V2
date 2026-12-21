(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.CasaChristmasTreeCore=factory();
})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const DEVICE={deviceId:'434db3',channel:0};
 const SIZE=76;
 function preferences(value){
  if(!value||typeof value!=='object'||typeof value.shown!=='boolean')throw Error('Visibilidade da árvore de Natal inválida.');
  if(value.automaticPresence!==undefined&&typeof value.automaticPresence!=='boolean')throw Error('Modo automático da árvore inválido.');
  const position=value.position;
  if(!position||typeof position.room!=='string'||!Number.isFinite(position.x)||!Number.isFinite(position.y)||
   position.x<0||position.y<0||position.x>1600||position.y>1600||
   (position.floor!==undefined&&!['3','4','-1'].includes(position.floor)))throw Error('Posição da árvore de Natal inválida.');
  const {room,x,y,floor}=position;
  return {shown:value.shown,...(value.automaticPresence===undefined?{}:{automaticPresence:value.automaticPresence}),position:{room,x,y,...(floor===undefined?{}:{floor})}};
 }

 // Read-only occupancy decision: unknown or stale data never means an empty house.
 function presenceTarget(value,now=Date.now()){
  const age=now-Number(value?.checkedAt),people=value?.people;
  if(!Number.isFinite(age)||age<0||age>180000||!Array.isArray(people)||people.length!==3)return null;
  if(people.some(p=>p?.state==='home'))return true;
  return people.every(p=>p?.state==='away')?false:null;
 }
 function presenceAutomation({enabled,presence,snapshot,dirty,command,changed=()=>{}}){
  let busy=false,attempted=null,lastTarget=null,message='',revision=0,rerun=false;
  const notify=text=>{if(message!==text){message=text;changed()}};
  async function run(){
   if(busy)return;
   if(!enabled()){attempted=lastTarget=null;notify('Modo manual · controlo Shelly normal.');return}
   const p=presence();
   if(!p?.emitter){notify('Automático ativo. O dispositivo emissor executa a regra, com a app aberta.');return}
   const target=presenceTarget(p);
   if(target===null){notify('À espera de presenças atuais confirmadas. Mantém o estado da árvore.');return}
   if(target!==lastTarget){attempted=null;lastTarget=target}
   const state=snapshot();
   if(!state.configured){notify('Associe o Shelly da árvore para usar o modo automático.');return}
   if(dirty()||state.pending||!state.canControl||typeof state.on!=='boolean'){notify('À espera de uma leitura Shelly disponível para controlo.');return}
   if(state.on===target){attempted=null;notify(target?'Automático · há alguém em casa.':'Automático · os três estão ausentes.');return}
   if(attempted===target){notify('Comando ainda não confirmado. Sem repetição automática; consulte o Shelly ou desative e reative este modo para tentar novamente.');return}
   const turn=revision;busy=true;notify(target?'A ligar por presença em casa…':'A desligar: os três estão ausentes…');
   try{const result=await command(target);if(turn!==revision)return;if(result?.deferred){notify('À espera de disponibilidade do emissor e do Shelly.');return}attempted=target;notify(result?.accepted===false?'Não foi possível confirmar o comando. Sem repetição automática.':'Comando enviado. A aguardar confirmação do Shelly.')}catch{if(turn!==revision)return;attempted=target;notify('Não foi possível confirmar o comando. Sem repetição automática.')}finally{busy=false;changed();if(rerun){rerun=false;void run()}}
  }
  return {run,message:()=>message,busy:()=>busy,reset(){revision++;attempted=lastTarget=null;if(busy)rerun=true}};
 }

 return {DEVICE,SIZE,preferences,presenceTarget,presenceAutomation};
});
