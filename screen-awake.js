/* Optional screen-awake setting; belongs to this browser only. */
(function(){
 'use strict';
 const dialog=document.getElementById('settings-dialog'),list=dialog?.querySelector('.settings-sections');
 if(!list||!window.CasaScreenAwakeCore)return;
 const t2=!!document.querySelector('#plant-display-settings .row-check');
 const row=document.createElement(t2?'button':'label');row.className=(t2?'settings-row':'check-row')+' screen-awake-setting';
 const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/></svg>';
 row.innerHTML=icon+'<span class="screen-awake-copy"><span>Manter ecrã sempre ativo</span><small class="screen-awake-status" role="status" aria-live="polite"></small></span>';
 const check=document.createElement('span');check.className='row-check';check.setAttribute('aria-hidden','true');check.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>';
 let input;
 if(t2){row.type='button';row.setAttribute('role','switch');row.append(check)}
 else{input=document.createElement('input');input.type='checkbox';input.setAttribute('role','switch');row.append(input,check)}
 list.before(row);
 const feedback=row.querySelector('small');
 const labels={off:'Desativado · neste dispositivo',requesting:'A ativar…',active:'Ativo · Wake Lock',suspended:'Suspenso · aplicação em segundo plano',released:'Libertado pelo sistema · toque para retomar',blocked:'Não autorizado pelo navegador ou sistema · toque para tentar novamente',gesture:'Alternativa silenciosa · toque no ecrã para iniciar',playing:'Alternativa silenciosa em reprodução · bloqueio não confirmável pela API'};
 let control;
 let storage;try{storage=localStorage}catch{storage={getItem(){throw Error()},setItem(){throw Error()}}}
 control=window.CasaScreenAwakeCore.create({doc:document,win:window,nav:navigator,storage,key:t2?'casa-device-screen-awake-t2-v1':'casa-device-screen-awake-duplex-v1',change(value){
  row.setAttribute('aria-checked',String(value.enabled));if(input)input.checked=value.enabled;
  feedback.textContent=labels[value.state]+(value.persisted?'':' · preferência não guardada');
 },createVideo(){
  const video=document.createElement('video');video.muted=false;video.defaultMuted=false;video.volume=1;
  video.setAttribute('playsinline','');video.setAttribute('webkit-playsinline','');video.setAttribute('aria-hidden','true');video.tabIndex=-1;video.disablePictureInPicture=true;video.className='screen-awake-video';
  for(const type of ['webm','mp4']){const source=document.createElement('source');source.src='assets/awake-silent.'+type;source.type='video/'+type;video.append(source)}
  // NoSleep.js 0.12.0 media: verified digital-silence audio tracks.
  // Do not mute: Chromium may ignore hidden muted videos for screen wake locks.
  // Playback is user-activated; there are no reload timers or audible samples.
  video.addEventListener('loadedmetadata',()=>{if(video.duration<=1)video.loop=true;else video.addEventListener('timeupdate',()=>{if(video.currentTime>.5)video.currentTime=Math.random()})});
  for(const event of ['pause','ended','error'])video.addEventListener(event,()=>control?.mediaStopped());
  document.body.append(video);return video;
 }});
 row.addEventListener(t2?'click':'change',()=>{void control.set(input?input.checked:!control.snapshot().enabled)});
 // Touches inside the same-origin MeteoNL iframe can unlock the silent fallback too.
 const frames=new WeakSet();
 const attach=()=>document.querySelectorAll('iframe').forEach(frame=>{
  if(frames.has(frame))return;frames.add(frame);
  const bind=()=>{try{for(const event of ['pointerdown','touchend','keydown'])frame.contentDocument?.addEventListener(event,()=>control.retry())}catch{}};
  frame.addEventListener('load',bind);bind();
 });
 new MutationObserver(attach).observe(document.body,{childList:true,subtree:true});attach();
})();
