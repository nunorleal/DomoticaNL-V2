/* Small, local UI jobs only. Never schedules commands, collection or sync. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory;else root.CasaUIWork=factory(root,root.document)})(typeof window==='undefined'?globalThis:window,function(win,doc){
 'use strict';
 const now=()=>win.performance?.now?.()??Date.now();let lastInput=-Infinity;
 for(const event of ['input','keydown'])doc.addEventListener(event,()=>{lastInput=now()},{capture:true,passive:true});
 function visible(node){
  if(!node||doc.hidden)return false;
  for(let el=node;el;el=el.parentElement){if(el.hidden||el.tagName==='DIALOG'&&!el.open||el.tagName==='DETAILS'&&!el.open)return false}
  return true;
 }
 function editing(container){const active=doc.activeElement;return !!(active&&container.contains(active)&&active.matches('input,textarea,select,[contenteditable=true]'))}
 function task(callback,{quiet=120,maxWait=1000,blocked=()=>false}={}){
  let pending=false,timer=null,frame=null,since=0;
  function cancel(){pending=false;if(timer!==null)win.clearTimeout(timer);if(frame!==null)(win.cancelAnimationFrame||win.clearTimeout).call(win,frame);timer=frame=null}
  function check(){timer=null;if(!pending)return;if(blocked()){timer=win.setTimeout(check,150);return}const wait=Math.min(quiet-(now()-lastInput),maxWait-(now()-since));if(wait>0){timer=win.setTimeout(check,wait);return}pending=false;callback()}
  function schedule(){if(pending)return;pending=true;since=now();frame=(win.requestAnimationFrame||((f)=>win.setTimeout(f,16))).call(win,()=>{frame=null;check()})}
  function flush(){cancel();callback()}
  return {schedule,cancel,flush};
 }
 function observeFrames(bind){
  const seen=new WeakSet();function attach(frame){if(seen.has(frame)||frame.isConnected===false)return;seen.add(frame);const load=()=>bind(frame);frame.addEventListener('load',load);load()}
  function visit(node){if(node.nodeType!==1)return;if(node.matches('iframe'))attach(node);else for(const frame of node.querySelectorAll('iframe'))attach(frame)}
  const observer=new win.MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)visit(node)});
  for(const frame of doc.querySelectorAll('iframe'))attach(frame);
  observer.observe(doc.body,{childList:true,subtree:true});return observer;
 }
 return {task,visible,editing,observeFrames};
});
