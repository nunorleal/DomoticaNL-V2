/* Opening the counter is passive; the refresh button uses the normal Cloud queue. */
(function(){
 'use strict';const $=id=>document.getElementById(id),pill=document.createElement('button');pill.id='shelly-activity';pill.className='shelly-activity cloud-activity-rail';pill.type='button';pill.innerHTML='<span class="cloud-rail-heading">Shelly</span><strong id="cloud-rail-percent">—</strong><span class="cloud-rail-track" aria-hidden="true"><i></i></span><span id="cloud-activity-label" hidden>Shelly · Por consultar</span>';
 const rails=document.createElement('div');rails.className='plan-status-rails';rails.setAttribute('role','group');rails.setAttribute('aria-label','Estado Shelly e consumo da casa');document.body.append(rails);rails.append(pill);const energy=$('energy-pin');if(energy)rails.append(energy);const floors=document.querySelector('.floor-dots');if(floors)rails.append(floors);
 const dialog=document.createElement('dialog');dialog.id='cloud-activity-dialog';dialog.className='popup cloud-activity-popup';dialog.setAttribute('aria-labelledby','cloud-activity-title');dialog.innerHTML='<button class="popup-close" aria-label="Fechar estado Shelly">'+icon('x')+'</button><button id="cloud-activity-refresh" type="button" aria-label="Atualizar Shelly" title="Atualizar Shelly" disabled>'+icon('refresh')+'</button><span class="eyebrow">COMUNICAÇÃO · SHELLY CLOUD</span><h2 id="cloud-activity-title">Estado dos pedidos</h2><p id="cloud-activity-state" role="status" aria-live="polite"></p><progress id="cloud-activity-progress" aria-label="Equipamentos consultados"></progress><dl class="cloud-activity-metrics"><div><dt>Equipamentos desta consulta</dt><dd id="cloud-activity-devices"></dd></div><div><dt>Pedidos desta atualização</dt><dd id="cloud-activity-cycle"></dd></div><div><dt>Indisponíveis</dt><dd id="cloud-activity-unavailable"></dd></div><div><dt>Dados desatualizados</dt><dd id="cloud-activity-stale"></dd></div><div><dt>Ainda por consultar</dt><dd id="cloud-activity-pending"></dd></div><div><dt>Em espera pelo popup</dt><dd id="cloud-activity-paused"></dd></div><div><dt>Comandos por confirmar</dt><dd id="cloud-activity-confirming"></dd></div><div><dt>Pedidos terminados nesta sessão</dt><dd id="cloud-activity-completed"></dd></div><div><dt>Pedidos falhados nesta sessão</dt><dd id="cloud-activity-failed"></dd></div><div><dt>Pedidos em fila / em curso</dt><dd id="cloud-activity-queued"></dd></div><div><dt>Última consulta dos equipamentos</dt><dd id="cloud-activity-last"></dd></div></dl><p class="settings-explanation">No recetor, a percentagem indica os equipamentos com dados recebidos pelo Supabase; 100% não significa que todos estejam online. O amarelo indica Shelly reportados offline; repouso e leituras por atualizar não alteram a cor. Os detalhes mantêm os avisos de leituras antigas ou sem estado confirmado. No emissor, as consultas automáticas decorrem em segundo plano, a cada 30 segundos após a consulta geral terminar. Ao abrir um dispositivo, os restantes ficam em espera e conservam as últimas leituras. Dados antigos ou ainda por consultar não significam que o Shelly esteja offline. Ao fechar, a atualização geral retoma. Pode usar os controlos com dados recentes durante a atualização. Os comandos interrompem consultas de fundo para terem prioridade. A confirmação consulta apenas os equipamentos envolvidos: até três verificações para relés e cinco para estores, com intervalos crescentes. Depois termina, mesmo sem confirmação, e o resultado fica indicado no aparelho. Se a Cloud limitar os pedidos, a app respeita o tempo indicado; sem indicação, começa com uma espera de 2,5 s e aumenta se houver nova recusa. O aparelho que abriu é consultado primeiro na recuperação. As janelas do mesmo endereço partilham o espaçamento dos pedidos. Cada equipamento continua a validar o seu estado antes de aceitar um comando. O contador inclui apenas os equipamentos associados nesta app e os pedidos desta janela; outras apps ou janelas podem usar a mesma conta.</p>';document.body.append(dialog);
 let drawSignature='';
 const refreshButton=$('cloud-activity-refresh');
 let updating=false;

 function updateRefreshButton(cloud, activity){
  refreshButton.disabled=updating||cloud.isBusy()||
   ['unconfigured','dirty','cooldown'].includes(activity.phase);
  refreshButton.setAttribute('aria-busy',String(updating));
 }

 refreshButton.addEventListener('click',async()=>{
  const cloud=window.CasaShelly;
  if(!cloud||refreshButton.disabled)return;
  updating=true;
  draw();
  try{await cloud.refresh({force:true})}finally{updating=false;draw()}
 });

 function draw(){const cloud=window.CasaShelly,d=cloud?.activitySnapshot();if(!d)return;
  updateRefreshButton(cloud,d);const reception=window.CasaShellyLive?.reception?.(),shared=CasaCloudActivityCore.receptionProgress(d,reception);const progress=CasaCloudActivityCore.progress(d),signature=JSON.stringify([d,progress,reception,dialog.open]);if(signature===drawSignature)return;drawSignature=signature;pill.dataset.state=progress.tone;pill.style.setProperty('--cloud-progress',progress.percent+'%');$('cloud-rail-percent').textContent=d.configuredDevices?progress.percent+'%':'—';$('cloud-activity-label').textContent='Shelly · '+d.label+(d.phase==='ready'?' '+d.availableDevices+'/'+d.configuredDevices:'');pill.setAttribute('aria-label','Estado Shelly: '+d.label+'. Abrir contador dos pedidos');pill.title=d.label+' · '+progress.percent+'% · Ver pedidos à Shelly Cloud';$('cloud-activity-state').textContent=d.label;dialog.dataset.state=d.tone;
  $('cloud-activity-progress').max=d.totalDevices||1;$('cloud-activity-progress').value=d.doneDevices;$('cloud-activity-progress').hidden=!d.totalDevices;
  $('cloud-activity-devices').textContent=d.doneDevices+' / '+d.totalDevices;$('cloud-activity-cycle').textContent=d.doneRequests+' / '+d.totalRequests;$('cloud-activity-unavailable').textContent=d.unavailable;$('cloud-activity-stale').textContent=d.staleDevices;$('cloud-activity-pending').textContent=d.pendingDevices;$('cloud-activity-paused').textContent=d.pausedDevices;$('cloud-activity-confirming').textContent=d.confirming;$('cloud-activity-completed').textContent=d.session.completed;$('cloud-activity-failed').textContent=d.session.failed;$('cloud-activity-queued').textContent=d.session.queued+' / '+d.session.active;$('cloud-activity-last').textContent=d.lastFetched?new Date(d.lastFetched).toLocaleTimeString('pt-PT'):'Por consultar';
  if(shared){
   pill.dataset.state=shared.tone;pill.style.setProperty('--cloud-progress',shared.percent+'%');
   $('cloud-rail-percent').textContent=reception.total?shared.percent+'%':'—';
   pill.title=shared.label+' · Dados recebidos pelo Supabase';pill.setAttribute('aria-label','Shelly: '+shared.label+'. Abrir detalhes');
   $('cloud-activity-state').textContent=shared.label;dialog.dataset.state=shared.tone;
   $('cloud-activity-progress').max=reception.total||1;$('cloud-activity-progress').value=reception.received;$('cloud-activity-progress').hidden=!reception.total;
   $('cloud-activity-devices').textContent=reception.received+' / '+reception.total+' · dados recebidos';
   $('cloud-activity-last').textContent=reception.lastReceived?new Date(reception.lastReceived).toLocaleTimeString('pt-PT'):'A aguardar o emissor';
  }

 }
 pill.addEventListener('click',()=>{showPopup('cloud-activity-dialog');draw()});dialog.querySelector('.popup-close').addEventListener('click',()=>dialog.close());window.addEventListener('shellyactivitychange',draw);setInterval(()=>{if(!document.hidden){draw();window.CasaHouseSummary?.sync();window.CasaOffline?.sync()}},1000);draw();
})();
