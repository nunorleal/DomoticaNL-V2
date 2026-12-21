/* Presence rules reuse native snapshots and commands; inventory never reads the network. */
(function(){
 'use strict';
 const C=window.CasaPresenceRulesCore,house=document.currentScript.dataset.house,t2=house==='t2',storageKey=(t2?'casa-nl-':'casa-leal-')+'presence-rules-v1';
 const host=document.getElementById('presence-settings-content');if(!host)return;
 let settings=C.empty(),dirty=false,painted='';try{settings=C.validate(JSON.parse(localStorage.getItem(storageKey)||'null'))}catch{}
 const box=document.createElement('details');box.className='presence-rule-settings';box.open=true;
 box.innerHTML='<summary>Automatizações de entrada e saída</summary><p>Escolhe o que cada Shelly faz quando a última pessoa sai ou quando a primeira regressa.</p><label class="presence-rule-order"><span>Organizar por</span><select aria-label="Organizar os Shelly"><option value="room">Divisão</option><option value="name">Nome · A–Z</option><option value="type">Tipo de equipamento</option></select></label><p class="presence-rule-legend">— Não alterar · ✓ Ligar · ⏻ Desligar</p><form><label class="presence-rule-enabled"><span>Ativar estas regras</span><input type="checkbox" name="enabled"></label><div class="presence-rule-scroll" role="region" aria-label="Ações dos dispositivos por presença" tabindex="0"><table class="presence-rule-table presence-rule-devices"><caption class="presence-rule-sr">Automatizações de presença por equipamento</caption><colgroup><col class="presence-rule-name-col"><col><col></colgroup><thead><tr><th scope="col">Dispositivo</th><th scope="col">Quando a casa fica vazia</th><th scope="col">Quando alguém regressa</th></tr></thead><tbody></tbody></table></div><div class="presence-rule-notices"></div><button type="submit" class="primary-action">Guardar regras</button><button type="button" class="secondary-action" data-cancel>Cancelar alterações</button></form><p class="presence-rule-status" role="status"></p><p class="presence-rule-note">Só o emissor executa estas regras, com a app aberta e presenças recentes. «Por confirmar» não significa casa vazia. Ao guardar, a condição atual é avaliada logo. Cada ação é pedida uma vez por entrada, saída ou nova gravação, sem repetir comandos já enviados.</p>';
 host.append(box);
 const form=box.querySelector('form'),list=box.querySelector('.presence-rule-devices'),status=box.querySelector('.presence-rule-status'),enabled=form.elements.enabled,order=box.querySelector('.presence-rule-order select'),notices=box.querySelector('.presence-rule-notices');
 const compare=new Intl.Collator('pt-PT',{numeric:true,sensitivity:'base'}).compare;
 const adapter=()=>window.CasaRoomPowerAdapter;
 const legacyTree=()=>window.CasaChristmasTree?.snapshot?.().automaticPresence===true;
 const isTree=e=>e.role==='christmasTree'||e.role==='appliance'&&e.id==='christmasTree';
 const types={light:'Iluminação',heater:'Climatização',dehumidifier:'Climatização',fan:'Climatização',christmasTree:'Decoração',media:'Multimédia',office:'Escritório',kitchen:'Eletrodomésticos',appliance:'Eletrodomésticos',cover:'Estores',sensor:'Sensores',window:'Sensores',door:'Sensores',energy:'Medidores',meter:'Medidores',ev:'Carregamento',alarm:'Alarme'};
 function roomName(id){
  if(t2){const named=typeof rooms!=='undefined'?rooms.find(r=>r.id===id)?.name:null;return named||({cellar:'Cave',master:'Quarto principal',bedroom2:'Quarto do Gui',living:'Sala',kitchen:'Cozinha',balcony:'Varanda',bath1:'Casa de banho 1',bath2:'Casa de banho 2',hall:'Corredor'})[id]||id||'Outros'}
  const [floor,...parts]=String(id||'').split(':'),name=window.CasaRoomNames?.get(floor,parts.join(':'))||parts.join(':');
  return name?name+' · '+(window.CasaPlans?.[floor]?.name||'Piso '+floor):'Outros';
 }
 function control(entry){
  const api=t2?window.CasaShelly:window.CasaCloudRead,result=rawControl(entry);if(!result?.command)return result;
  return {...result,command:on=>api?.automationCommand?api.automationCommand(()=>result.command(on)):result.command(on)};
 }
 function rawControl(entry){
  if(entry.readOnly)return null;
  if(isTree(entry)){
   const api=t2?window.CasaShelly:window.CasaCloudRead,s=t2?api?.christmasTreeSnapshot():api?.appliancePowerSnapshot('christmasTree');
   const clean=t2?!api?.hasUnsavedChanges():!window.CasaShellySetup?.isDirty();
   return {...s,canControl:!!s?.canControl&&clean&&!legacyTree(),command:on=>t2?api.commandChristmasTree(on):api.commandAppliance('christmasTree',on)};
  }
  return adapter()?.control(entry);
 }
 function devices(){
  const a=adapter();if(!a)return [];
  let server='',config={};try{config=t2?window.ShellyCore.activeConfig(JSON.parse(localStorage.getItem('casa-nl-shelly-cloud-v1')||'{}')):window.CasaShellySetup.activeSnapshot();server=config.server||''}catch{}
  const entries=a.entries().map(e=>({...e}));
  if(t2&&config.ev?.relay){const b=config.ev.relay;entries.push({role:'ev',id:'relay',key:JSON.stringify([server,b.deviceId,'switch',b.channel]),room:'cellar',name:'Carregamento · Alimentação'})}
  // The tree is outside the room consumption inventory in Condados and needs its native relay API.
  const treeState=t2?window.CasaShelly?.christmasTreeSnapshot?.():window.CasaCloudRead?.appliancePowerSnapshot?.('christmasTree');
  const treeBinding=config.christmasTree,position=window.CasaChristmasTree?.snapshot?.().position;
  if(treeState?.configured){
   const key=t2?window.CasaShelly.consumptionSnapshot('christmasTree').key:treeBinding?treeBinding.deviceId+':'+treeBinding.channel+':auto':null;
   if(key){const i=entries.findIndex(isTree);if(i>=0)entries.splice(i,1);entries.push({role:t2?'christmasTree':'appliance',id:t2?'tree':'christmasTree',key,room:t2?(position?.room||'living'):(position?.floor||'3')+':'+(position?.room||'living'),name:'Árvore de Natal'})}
  }
  // Include non-switch Shelly associations as informative rows, with no invented on/off command.
  if(t2){for(const r of window.CasaShelly?.houseSnapshot?.().deviceRows||[]){if(entries.some(e=>e.role===r.kind&&String(e.id)===String(r.key)))continue;entries.push({role:r.kind,id:r.key,room:r.room,name:r.name,key:'info:'+r.kind+':'+r.key,readOnly:true})}}
  else{
   const extra=(role,id,room,b,name)=>{if(b)entries.push({role,id,room,name,key:'info:'+role+':'+id,readOnly:true})};
   extra('energy','house','-1:garage',config.homeEnergy,'Contador geral');
   for(const [id,room,name]of [['meteoSensor','3:master','Sensor MeteoNL'],['garageSensor','-1:garage','Sensor de temperatura e humidade'],['livingSensor','3:living','Sensor de temperatura e humidade'],['masterSensor','3:master','Sensor de temperatura e humidade']])extra('sensor',id,room,config[id],name);
   extra('door','entrance','3:living',config.entranceContact,'Porta de entrada');extra('door','gate','-1:garage',config.gateContact,'Portão');
   for(const [id,b]of Object.entries(config.windowContacts||{})){const w=window.CasaHomeCore?.WINDOWS.find(w=>w.id===id);extra('window',id,w?w.floor+':'+w.room:'',b,'Sensor da janela')}
  }
  const result=[],seen=new Set();
  for(const entry of entries){
   let current=null;try{current=isTree(entry)?treeState:a.control(entry)}catch{}
   const supported=!entry.readOnly&&!!current?.configured&&typeof current.command==='function'&&!(entry.role==='kitchen'&&['hob','oven'].includes(entry.id))&&!(entry.role==='ev'&&entry.id!=='relay')&&!['cover','meter','energy','sensor','window','door'].includes(entry.role);
   // Native tree snapshots do not expose a command function; the wrapper above supplies it.
   const editable=isTree(entry)?!!treeState?.configured:supported;
   let identity,target;
   if(editable){try{if(t2){const key=JSON.parse(entry.key);if(!Array.isArray(key)||key.length!==4)continue;identity=JSON.stringify([key[0],key[1],key[3]])}else{const match=/^([a-f\d]+):(\d+):/i.exec(entry.key);if(!match)continue;identity=JSON.stringify([server,match[1].toLowerCase(),Number(match[2])])}}catch{continue}
    if(seen.has(identity))continue;seen.add(identity);target=JSON.stringify([entry.role,String(entry.id),identity]);
   }else target='info:'+entry.role+':'+entry.id;
   const roomLabel=roomName(entry.room),name=entry.role==='light'?(t2?entry.name:'Luz · '+roomLabel):entry.name;
   result.push({...entry,target,name,roomLabel,typeLabel:isTree(entry)?'Decoração':entry.role==='appliance'&&['tv','vodafone','soundbar','playstation','unifi'].includes(entry.id)?'Multimédia':entry.role==='appliance'&&['monitor','apollo','terramaster','backup'].includes(entry.id)?'Escritório':entry.role==='appliance'&&entry.id==='fan'?'Climatização':types[entry.role]||'Outros',readOnly:!editable});
  }
  return result;
 }
 const busy=()=>t2?!!window.CasaShelly?.isBusy():!!window.CasaCloudRead?.isBusy();
 const engine=C.create({config:()=>settings,presence:()=>window.CasaPresence?.automationSnapshot?.(),devices,control,busy,
  authorize:async()=>!!window.CasaHistorySyncAccess?.ensureWriter&&await window.CasaHistorySyncAccess.ensureWriter(),changed:()=>{if(!dirty)status.textContent=engine.message()}});
 const actions=[['keep','—','Não alterar'],['on','✓','Ligar'],['off','⏻','Desligar']];
 const iconPaths={
  light:'<path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2Z"/>',
  tree:'<path d="m12 2-5 6h3l-5 6h4l-5 5h6v3h4v-3h6l-5-5h4l-5-6h3Z"/>',
  sensor:'<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0Zm2-6v10"/>',
  cover:'<path d="M4 3h16v16H4zm0 4h16M4 11h16M4 15h16m-4 4v3"/>',
  media:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="m8 21 4-4 4 4"/>',
  heater:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 8v8m4-8v8m4-8v8"/>',
  dehumidifier:'<path d="M12 3s-7 8-7 12a7 7 0 0 0 14 0c0-4-7-12-7-12Z"/>',
  washer:'<rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="14" r="5"/><path d="M7 6h.01M11 6h6"/>',
  kitchen:'<path d="M4 10h16v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3Zm-2 0h20M9 7V3m6 4V3"/>',
  fan:'<circle cx="12" cy="12" r="2"/><path d="M10 10C3 8 6 1 10 3c3 1 4 4 3 7m1 1c5-5 10 0 7 3-2 3-5 3-8 0m-2 0c2 7-5 9-6 5-1-3 1-6 5-7"/>',
  power:'<path d="M12 2v10m-5-7a9 9 0 1 0 10 0"/>',
  alarm:'<path d="M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6Zm0 5v6m0 4h.01"/>',
  plug:'<path d="M8 2v5m8-5v5M5 7h14v4a7 7 0 0 1-14 0Zm7 11v4"/>'
 };
 function icon(item){
  const kind=isTree(item)?'tree':item.role==='light'?'light':['sensor','window','door'].includes(item.role)?'sensor':item.role==='cover'?'cover':item.role==='alarm'?'alarm':item.role==='ev'?'plug':['heater','dehumidifier','fan'].includes(item.role)?item.role:['washer','dishwasher'].includes(item.id)?'washer':item.id==='fan'?'fan':['kitchen'].includes(item.role)||['hob','oven','boiler'].includes(item.id)?'kitchen':['media','office'].includes(item.role)||['tv','monitor','apollo','terramaster','backup','vodafone','unifi','soundbar','playstation'].includes(item.id)?'media':'plug';
  return '<svg class="presence-rule-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+iconPaths[kind]+'</svg>';
 }
 function choose(group,value){
  group.dataset.value=value;
  for(const button of group.querySelectorAll('[role=radio]')){const checked=button.dataset.action===value;button.setAttribute('aria-checked',String(checked));button.tabIndex=checked?0:-1}
 }
 function highlight(row){const active=[...row.querySelectorAll('.presence-rule-segment')].some(g=>g.dataset.value!=='keep');row.classList.toggle('has-presence-rule',active);row.querySelector('.presence-rule-badge').textContent=active?'Com ações de presença':''}
 function arrange(){
  const all=[...list.querySelectorAll('.presence-rule-device')];
  const group=row=>order.value==='room'?row.dataset.room:order.value==='type'?row.dataset.type:'';
  all.sort((a,b)=>compare(group(a),group(b))||compare(a.dataset.name,b.dataset.name)||compare(a.dataset.target,b.dataset.target));
  const frag=document.createDocumentFragment();let name=null,body=null;
  for(const row of all){const next=group(row);if(next!==name){name=next;body=document.createElement('tbody');if(name){const heading=document.createElement('tr');heading.className='presence-rule-group';const th=document.createElement('th');th.colSpan=3;th.scope='rowgroup';th.textContent=name;heading.append(th);body.append(heading)}frag.append(body)}body.append(row)}
  for(const body of [...list.tBodies])body.remove();list.append(frag);
 }
 order.addEventListener('change',arrange);
 function paint(){
  if(dirty||window.CasaUIWork&&!window.CasaUIWork.visible(box))return;const all=devices().filter(item=>!item.readOnly),legacy=legacyTree(),signature=JSON.stringify([settings,legacy,all.map(d=>[d.target,d.name,d.roomLabel,d.typeLabel,d.readOnly])]);if(signature===painted)return;painted=signature;enabled.checked=settings.enabled;for(const body of [...list.tBodies])body.remove();notices.replaceChildren();
  if(!all.length){const p=document.createElement('p');p.textContent='Associa um Shelly com saída de ligar/desligar para configurar ações de presença.';notices.append(p)}
  for(const item of all){
   const row=document.createElement('tr');row.className='presence-rule-device';row.dataset.target=item.target;row.dataset.name=item.name;row.dataset.room=item.roomLabel;row.dataset.type=item.typeLabel;row.dataset.editable=String(!item.readOnly);if(isTree(item))row.dataset.tree='true';
   const cell=document.createElement('th');cell.scope='row';cell.title=item.name;
   const title=document.createElement('span');title.className='presence-rule-name';title.innerHTML=icon(item);const name=document.createElement('span');name.textContent=item.role==='light'?'Iluminação':item.name;title.append(name);cell.append(title);
   const badge=document.createElement('span');badge.className='presence-rule-badge presence-rule-sr';cell.append(badge);row.append(cell);
   for(const [when,text]of [['away','Quando a casa fica vazia'],['home','Quando alguém regressa']]){
    const td=document.createElement('td'),group=document.createElement('div');group.className='presence-rule-segment';group.dataset.when=when;group.setAttribute('role','radiogroup');group.setAttribute('aria-label',text+' · '+item.name);
    for(const [value,symbol,label]of actions){const button=document.createElement('button');button.type='button';button.dataset.action=value;button.setAttribute('role','radio');button.setAttribute('aria-label',label+' · '+text+' · '+item.name);button.title=label;const glyph=document.createElement('span');glyph.setAttribute('aria-hidden','true');glyph.textContent=symbol;button.append(glyph);group.append(button)}
    const rule=settings.rules.find(r=>r.target===item.target&&r.when===when);choose(group,isTree(item)&&legacy?(when==='home'?'on':'off'):rule?(rule.on?'on':'off'):'keep');td.append(group);row.append(td);
   }
   if(isTree(item)&&legacy)cell.title+=' · Modo próprio ativo. Alterar estas ações e guardar substitui esse modo.';
   highlight(row);list.append(row);
  }
  arrange();
  if(legacy&&all.some(isTree)){const p=document.createElement('p');p.className='presence-rule-tree-note';p.textContent='Árvore de Natal: o modo próprio mantém-se ativo até alterares as suas ações e guardares.';notices.append(p)}
  const unavailable=settings.rules.filter(r=>!all.some(d=>d.target===r.target));
  if(unavailable.length){const p=document.createElement('p');p.textContent=unavailable.length+' regra(s) aguardam a associação original do Shelly. Não serão aplicadas a outro equipamento.';notices.append(p)}
  status.textContent=engine.message();
 }
 function apply(value,publish=false,takeTree=false){
  const clean=C.validate(value),same=JSON.stringify(settings)===JSON.stringify(clean);if(same&&!takeTree){if(publish)void engine.reconcile();return}
  try{localStorage.setItem(storageKey,JSON.stringify(clean))}catch{status.textContent='Não foi possível guardar as regras neste navegador.';return}
  settings=clean;
  if(takeTree){window.CasaChristmasTree?.applySharedAutomation(false);window.dispatchEvent(new CustomEvent('housepreferencechange',{detail:{setting:'christmas-tree-presence',value:false}}))}
  if(publish&&!same)window.dispatchEvent(new CustomEvent('housepreferencechange',{detail:{setting:'presence-rules',value:clean}}));
  paint();void engine.reconcile();
 }
 function edited(row){dirty=true;if(row){if(row.dataset.tree)row.dataset.treeEdited='true';highlight(row)}status.textContent='Alterações por guardar.'}
 form.addEventListener('change',()=>edited(null));
 form.addEventListener('click',event=>{const button=event.target.closest('.presence-rule-segment [role=radio]');if(!button)return;const group=button.closest('.presence-rule-segment');if(group.dataset.value===button.dataset.action)return;choose(group,button.dataset.action);edited(button.closest('.presence-rule-device'))});
 form.addEventListener('keydown',event=>{const button=event.target.closest('.presence-rule-segment [role=radio]');if(!button||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;event.preventDefault();const buttons=[...button.parentElement.querySelectorAll('[role=radio]')],at=buttons.indexOf(button),i=event.key==='Home'?0:event.key==='End'?buttons.length-1:(at+(['ArrowLeft','ArrowUp'].includes(event.key)?buttons.length-1:1))%buttons.length;buttons[i].click();buttons[i].focus({preventScroll:true})});
 form.addEventListener('submit',event=>{
  event.preventDefault();const visible=[...list.querySelectorAll('[data-editable=true]')],legacy=legacyTree(),editedTree=visible.some(r=>r.dataset.treeEdited==='true');
  const edited=visible.filter(r=>!r.dataset.tree||!legacy||r.dataset.treeEdited==='true'),targets=new Set(edited.map(r=>r.dataset.target));
  const rules=settings.rules.filter(r=>!targets.has(r.target));
  for(const row of edited)for(const group of row.querySelectorAll('.presence-rule-segment'))if(group.dataset.value!=='keep')rules.push({target:row.dataset.target,when:group.dataset.when,on:group.dataset.value==='on'});
  dirty=false;apply({version:1,enabled:enabled.checked,rules},true,legacy&&editedTree);paint();
 });
 box.querySelector('[data-cancel]').addEventListener('click',()=>{dirty=false;painted='';paint()});
 function refresh(){if(host.querySelector('.presence-history-shortcuts')&&host.lastElementChild!==box)host.append(box);paint();void engine.run()}
 window.CasaPresenceRules={applyShared:value=>apply(value),snapshot:()=>C.validate(settings),devices};
 for(const name of ['presencechange','energychange','shellychange','shellyactivitychange','sharedpreferencesapplied','roomnameschange','christmastreechange'])window.addEventListener(name,refresh);
 document.getElementById('presence-settings-group')?.addEventListener('toggle',refresh);box.addEventListener('toggle',refresh);
 setInterval(()=>{if(!document.hidden||window.CasaPresence?.automationSnapshot?.().emitter)refresh()},10000);
 refresh();
})();
