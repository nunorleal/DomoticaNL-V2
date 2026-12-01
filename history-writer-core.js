/* Writer transfers preserve history and remain scoped to the signed-in owner and house. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CasaHistoryWriterCore=factory()})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 function valid(house,writer){if(!['t2','duplex'].includes(house)||typeof writer!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(writer))throw Error('Identificação do emissor inválida.')}
 async function takeover(client,house,writer){
  valid(house,writer);
  const {data,error}=await client.rpc('casa_force_energy_writer',{p_house:house,p_writer:writer});
  if(error)throw Error(['PGRST202','42883'].includes(error.code)?'É necessário atualizar a função de transferência no Supabase.':'Não foi possível transferir o emissor. Verifique a ligação e tente novamente.');
  if(!['claimed','no_history'].includes(data))throw Error('O Supabase não confirmou a transferência.');
  return data;
 }
 async function verify(client,house,writer){
  valid(house,writer);
  const {data,error}=await client.rpc('casa_publish_energy_history',{p_house:house,p_writer:writer,p_reading_at:null,p_snapshot:null});
  if(error)throw Error('Não foi possível confirmar o emissor no Supabase.');
  if(data==='other_writer')return false;
  if(!['saved','unchanged'].includes(data))throw Error('Resposta de emissor inválida.');
  return true;
 }
 function prepareHistory(local,remote,core){const shared=core.validate(remote),out=core.backupSnapshot(local,shared);for(const [id,entry]of Object.entries(shared.entries))out.entries[id].last=[...entry.last];return core.validate(out)}
 return {takeover,verify,prepareHistory};
});
