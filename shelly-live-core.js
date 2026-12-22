/* Current Shelly observations: no credentials, commands or invented freshness. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CasaShellyLiveCore=factory()})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const idPattern=/^(?:[a-f0-9]{6,32}|XB[0-9]{1,15})$/i;
 const components=/^(?:(?:switch|cover|light|pm1|em|em1|emdata|em1data|temperature|humidity|window|bthomesensor|devicepower):\d+|relays|rollers|lights|meters|emeters|tmp|hum|bat|window|is_valid|sensor_error|unixtime|errors|overpower|overtemperature|overvoltage)$/;
 const fields=new Set('id obj_id output ison brightness current_pos pos_control positioning state errors overpower overtemperature overvoltage reactive apower power voltage current pf act_power total_act_power total_act_energy total_act aenergy ret_aenergy total temperature tC tF rh value units percent battery is_valid has_timer timer_remaining timer_duration timer_started_at timer_started source last_updated_ts last_update_ts open'.split(' '));
 function server(value){const u=new URL(value);if(u.protocol!=='https:'||!/^shelly-[a-z0-9-]+\.shelly\.cloud$/i.test(u.hostname)||u.port||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('Servidor Shelly inválido.');return u.origin}
 function clean(value,depth=0){
  if(depth>6)return null;
  if(value===null||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value))return value;
  if(typeof value==='string')return value.slice(0,100);
  if(Array.isArray(value))return value.slice(0,64).map(v=>clean(v,depth+1));
  if(!value||typeof value!=='object')return null;
  const out={};for(const [key,v]of Object.entries(value))if(fields.has(key)||/^\d{1,3}$/.test(key))out[key]=clean(v,depth+1);return out;
 }
 function device(value,id){
  if(value===null)return null;
  if(!value||typeof value!=='object'||String(value.id).toLowerCase()!==id.toLowerCase())throw Error('Estado Shelly inválido.');
  const status={};for(const [key,v]of Object.entries(value.status||{}))if(components.test(key))status[key]=clean(v);
  // Only the clock is needed from sys; network settings are never shared.
  if(Number.isFinite(value.status?.sys?.unixtime))status.sys={unixtime:value.status.sys.unixtime};
  return {id:id.toLowerCase(),online:value.online===true||value.online===1,...(value.error?{error:true}:{}),status,...(typeof value.code==='string'?{code:value.code.slice(0,100)}:{}),...(typeof value.type==='string'?{type:value.type.slice(0,100)}:{}),...(typeof value.gen==='string'||typeof value.gen==='number'?{gen:String(value.gen).slice(0,20)}:{})};
 }
 function observations(ids,result,at){return ids.map(id=>{if(typeof id!=='string'||!idPattern.test(id))throw Error('ID Shelly inválido.');return {id:id.toLowerCase(),at,device:device(result.devices.find(d=>d.id.toLowerCase()===id.toLowerCase())||null,id)}})}
 function validate(row,now=Date.now()){
  if(!row||!idPattern.test(row.device_id)||!Number.isSafeInteger(row.observed_at)||row.observed_at<=0||row.observed_at>now+300000)throw Error('Observação Shelly inválida.');
  return {id:row.device_id.toLowerCase(),at:row.observed_at,device:device(row.device,row.device_id)};
 }

 function stableDevice(d){if(!d)return d;const copy=JSON.parse(JSON.stringify(d));const timed=v=>v&&typeof v==='object'&&(v.has_timer===true||v.timer_remaining>0||v.timer_duration>0||Object.values(v).some(timed));if(!timed(copy.status)){if(copy.status?.sys)delete copy.status.sys.unixtime;delete copy.status?.unixtime}return copy}
 function running(d){
  if(!d||!d.online||d.error)return false;
  function scan(v){if(!v||typeof v!=='object')return false;if(v.output===true||v.ison===true||['opening','closing'].includes(v.state))return true;if(['power','apower','act_power','total_act_power'].some(k=>Number.isFinite(v[k])&&Math.abs(v[k])>10))return true;return Object.values(v).some(scan)}
  return scan(d.status);
 }
 function adaptive({now=Date.now}={}){
  const seen=new Map(),attempts=new Map(),focus=new Map();let allowed=new Set();
  function configure(ids){allowed=new Set(ids.map(id=>id.toLowerCase()));for(const m of [seen,attempts,focus])for(const id of m.keys())if(!allowed.has(id))m.delete(id)}
  function observe(rows){for(const r of rows)if(allowed.has(r.id))seen.set(r.id,{at:r.at,active:running(r.device)})}
  function request(ids){for(const id of ids)if(allowed.has(id))focus.set(id,now()+7000)}
  function select(local=[],retryAt=0){if(now()<retryAt)return [];const own=new Set(local);return [...allowed].map(id=>{const r=seen.get(id),interval=own.has(id)||(focus.get(id)||0)>now()?5000:r?.active?10000:30000;return {id,interval,age:now()-Math.max(r?.at??-Infinity,attempts.get(id)??-Infinity)}}).filter(r=>r.age>=r.interval).sort((a,b)=>{if(!Number.isFinite(a.age)&&!Number.isFinite(b.age))return a.interval-b.interval;return b.age/b.interval-a.age/a.interval||a.interval-b.interval}).slice(0,10).map(r=>r.id)}
  function attempted(ids){for(const id of ids)attempts.set(id,now())}
  function clear(){seen.clear();attempts.clear();focus.clear();allowed.clear()}
  return {configure,observe,request,select,attempted,clear};
 }
 function create({context,verify,pull,publish,notify,now=()=>Date.now()}){
  let lastContext=null;const tickets=new Map(),local=new Map();
  function scope(c){if(c!==lastContext){lastContext=c;tickets.clear();local.clear()}}
  function valid(c,current){return c&&context()===c&&current()}
  async function read(credentials,payload,current,direct){
   const c=context();scope(c);if(!c?.owner)throw Error('Inicie sessão no Supabase para receber os estados do emissor.');
   const host=server(credentials.server),ids=payload.ids;if(!Array.isArray(ids)||!ids.length||ids.length>10||ids.some(id=>!idPattern.test(id)))throw Error('Consulta Shelly inválida.');
   if(c.writer()){
    if(!await verify(c)||!valid(c,current)||!c.writer())throw Error('Não foi possível confirmar este dispositivo como emissor.');
    const result=await direct(()=>valid(c,current)&&c.writer());
    if(!valid(c,current)||!c.writer())throw Error('O emissor mudou durante a consulta.');
    const rows=observations(ids,result,now());void Promise.resolve(publish(c,host,rows)).catch(()=>{});return result;
   }
   const directIds=payload.feedback===true?ids.filter(id=>{const t=tickets.get(host+'|'+id.toLowerCase());return t&&t.remaining>0&&now()<=t.until}):[];
   if(directIds.length){
    for(const id of directIds)tickets.get(host+'|'+id.toLowerCase()).remaining--;
    const result=await direct(()=>valid(c,current)&&!c.writer()&&directIds.every(id=>(tickets.get(host+'|'+id.toLowerCase())?.until??0)>=now()),directIds);
    if(!valid(c,current)||c.writer())throw Error('A função deste dispositivo mudou durante a confirmação.');
    for(const row of observations(directIds,result,now()))local.set(host+'|'+row.id,row);
   }
   // Direct feedback never waits for Supabase. Other reads consume the shared cache.
   const cache=directIds.length===ids.length?new Map():await pull(c);
   if(!valid(c,current)||c.writer())throw Error('A função deste dispositivo mudou. Atualize os dados.');
   const rows=ids.map(id=>{const key=host+'|'+id.toLowerCase(),shared=cache.get(key),own=local.get(key);if(own&&(!shared||own.at>shared.at))return own;if(shared&&own)local.delete(key);return shared});
   const available=rows.filter(Boolean);
   return {devices:available.filter(r=>r.device!==null).map(r=>r.device),observations:Object.fromEntries(available.map(r=>[r.id,r.at])),pendingIds:ids.filter((id,i)=>!rows[i])};
  }
  function commandAccepted(credentials,payload){const c=context();scope(c);if(!c?.owner)return;const host=server(credentials.server),ids=[...new Set((payload.id?[payload.id]:(payload.devices||[]).map(d=>d.id)).map(id=>id.toLowerCase()))];if(!c.writer())for(const id of ids)tickets.set(host+'|'+id,{until:now()+30000,remaining:5});if(ids.length)void Promise.resolve(notify(c,host,ids)).catch(()=>{})}
  function prepareCommand(credentials,payload){const c=context();scope(c);if(!c?.owner||c.writer()||!idPattern.test(payload.id))return;const host=server(credentials.server);tickets.set(host+'|'+payload.id.toLowerCase(),{until:now()+30000,remaining:1})}
  return {read,commandAccepted,prepareCommand};
 }
 return {server,device,observations,validate,create,running,adaptive,stableDevice};
});
