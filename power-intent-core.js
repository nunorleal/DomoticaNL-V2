/* Visual request state only. Never changes a device reading or sends a command. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CasaPowerIntent=factory()})(typeof window==='undefined'?globalThis:window,function(){
 function create({now=Date.now,timeout=90000}={}){
  let target=null,executing=false,until=0;
  function clear(){target=null;executing=false}
  function start(value){if(target!==null||typeof value!=='boolean')return false;target=value;executing=true;until=now()+timeout;return true}
  function finish(){executing=false}
  function view(value,pending=false){
   if(target!==null&&(now()>=until||!executing&&!pending))clear();
   return {value:target===null?value:target,pending:target!==null};
  }
  return {start,finish,fail:clear,view};
 }
 return {create};
});
