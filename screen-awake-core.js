/* Device-local screen wake lock controller. No account, synchronisation or device commands. */
(function(root){
 'use strict';
 function create({doc,win,nav,storage,createVideo,change=()=>{},key='casa-device-screen-awake-v1'}){
  let enabled=false,persisted=true,sentinel=null,pending=null,video=null,epoch=0,state='off',disposed=false,pageActive=true;
  try{enabled=storage.getItem(key)==='1'}catch{persisted=false}
  const native=typeof nav.wakeLock?.request==='function';
  const emit=next=>{state=next;change({enabled,state,method:native?'native':'video',persisted})};
  const visible=()=>!doc.hidden&&!disposed&&pageActive;
  function stop(next){
   ++epoch;const held=sentinel;sentinel=null;
   if(held)Promise.resolve(held.release()).catch(()=>{});
   if(video)video.pause();
   emit(next);
  }
  function request(){
   if(!enabled||!visible()){return Promise.resolve()}
   if(sentinel&&!sentinel.released){emit('active');return Promise.resolve()}
   if(!native&&video&&!video.paused){emit('playing');return Promise.resolve()}
   if(pending)return pending;
   const generation=epoch;
   emit('requesting');
   // Invoke synchronously in a click/touch event, before any await, for media policies.
   let attempt;
   try{
    if(native)attempt=nav.wakeLock.request('screen');
    else{
     video??=createVideo();
     attempt=video.play();
    }
   }catch(error){attempt=Promise.reject(error)}
   const work=Promise.resolve(attempt).then(async held=>{
    if(native){
     if(generation!==epoch||!enabled||!visible()){await held.release();return}
     sentinel=held;
     held.addEventListener('release',()=>{if(sentinel!==held)return;sentinel=null;emit(enabled?(doc.hidden?'suspended':'released'):'off')});
     emit(held.released?'released':'active');
    }else if(generation===epoch&&enabled&&visible())emit(video.paused?'gesture':'playing');
    else if(!enabled||!visible())video.pause();
   }).catch(()=>{if(generation===epoch&&enabled)emit(native?'blocked':'gesture')}).finally(()=>{
    if(pending===work)pending=null;
    if(generation!==epoch&&enabled&&visible())void request();
   });
   pending=work;return work;
  }
  const resume=()=>{if(enabled)void request()};
  const visibility=()=>{pageActive=!doc.hidden;if(doc.hidden)stop(enabled?'suspended':'off');else resume()};
  const hide=()=>{pageActive=false;stop(enabled?'suspended':'off')};
  const foreground=()=>{pageActive=true;resume()};
  const gesture=()=>{if(enabled&&!sentinel&&state!=='playing')resume()};
  doc.addEventListener('visibilitychange',visibility);
  win.addEventListener('pageshow',foreground);win.addEventListener('focus',foreground);win.addEventListener('pagehide',hide);
  doc.addEventListener('pointerdown',gesture);doc.addEventListener('touchend',gesture);doc.addEventListener('keydown',gesture);
  emit(enabled?'suspended':'off');if(enabled)void request();
  return {
   set(value){enabled=!!value;try{storage.setItem(key,enabled?'1':'0');persisted=true}catch{persisted=false}if(enabled)return request();stop('off');return Promise.resolve()},
   retry:resume,
   mediaStopped(){if(enabled&&!native)emit(doc.hidden?'suspended':'gesture')},
   dispose(){disposed=true;enabled=false;stop('off');doc.removeEventListener('visibilitychange',visibility);win.removeEventListener('pageshow',foreground);win.removeEventListener('focus',foreground);win.removeEventListener('pagehide',hide);for(const type of ['pointerdown','touchend','keydown'])doc.removeEventListener(type,gesture)},
   snapshot:()=>({enabled,state,method:native?'native':'video',persisted})
  };
 }
 const api={create};if(typeof module==='object'&&module.exports)module.exports=api;else root.CasaScreenAwakeCore=api;
})(typeof window==='object'?window:globalThis);
