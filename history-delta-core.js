/* Merge recent-day patches into an existing validated energy history. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CasaHistoryDelta=factory()})(typeof window==='undefined'?globalThis:window,function(){
 function merge(base,record,validate){
  if(!record?.partial)return validate(record.snapshot);
  if(!base)throw Error('Missing history baseline');
  const entries={};
  for(const [key,e]of Object.entries(record.snapshot.entries)){
   const days={...(base.entries[key]?.days||{}),...e.days};
   for(const date of Object.keys(days).sort().slice(0,-400))delete days[date];
   entries[key]={last:e.last,days};
  }
  return validate({schemaVersion:1,entries});
 }
 return {merge};
});
