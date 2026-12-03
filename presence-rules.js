/* Presence rules reuse native snapshots and commands; inventory never reads the network. */
(function(){
 'use strict';
 const C=window.CasaPresenceRulesCore,house=document.currentScript.dataset.house,t2=house==='t2',storageKey=(t2?'casa-nl-':'casa-leal-')+'presence-rules-v1';
 const host=document.getElementById('presence-settings-content');if(!host)return;
 let settings=C.empty(),dirty=false,painted='';try{settings=C.validate(JSON.parse(localStorage.getItem(storageKey)||'null'))}catch{}
 const box=document.createElement('details');box.className='presence-rule-settings';box.open=true;
 box.innerHTML='<summary>Automatizações de entrada e saída</summary><p>Escolhe o que cada Shelly faz quando a última pessoa sai ou quando a primeira regressa.</p><label class="presence-rule-order"><span>Organizar por</span><select aria-label="Organizar os Shelly"><option value="room">Divisão</option><option value="name">Nome · A–Z</option><option value="type">Tipo de equipamento</option></select></label><p class="presence-rule-legend">O fundo azul identifica equipamentos com ações de presença configuradas.</p><form><label class="presence-rule-enabled"><span>Ativar estas regras</span><input type="checkbox" name="enabled"></label><div class="presence-rule-devices"></div><button type="submit" class="primary-action">Guardar regras</button><button type="button" class="secondary-action" data-cancel>Cancelar alterações</button></form><p class="presence-rule-status" role="status"></p><p class="presence-rule-note">Só o emissor executa estas regras, com a app aberta e presenças recentes. «Por confirmar» não significa casa vazia. Cada ação é pedida uma vez por entrada ou saída, sem repetição automática.</p>';
 host.append(box);
 const form=box.querySelector('form'),list=box.querySelector('.presence-rule-devices'),status=box.querySelector('.presence-rule-status'),enabled=form.elements.enabled,order=box.querySelector('.presence-rule-order select');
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
  // Include non-switch Shelly associations as informative cards, with no invented on/off command.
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
 function highlight(row){const active=[...row.querySelectorAll('select')].some(s=>s.value!=='keep');row.classList.toggle('has-presence-rule',active);row.querySelector('.presence-rule-badge').hidden=!active}
 function arrange(){
  const all=[...list.querySelectorAll('.presence-rule-device')],notices=[...list.querySelectorAll('[data-presence-notice]')];
  const group=row=>order.value==='room'?row.dataset.room:order.value==='type'?row.dataset.type:'';
  all.sort((a,b)=>compare(group(a),group(b))||compare(a.dataset.name,b.dataset.name)||compare(a.dataset.target,b.dataset.target));
  const frag=document.createDocumentFragment();let name=null,section=null;
  for(const row of all){const next=group(row);if(next!==name){name=next;section=document.createElement('div');section.className='presence-rule-group';if(name){const h=document.createElement('h4');h.textContent=name;section.append(h)}frag.append(section)}section.append(row)}
  list.replaceChildren(frag,...notices);
 }
 order.addEventListener('change',arrange);
 function paint(){
  if(dirty)return;const all=devices(),legacy=legacyTree(),signature=JSON.stringify([settings,legacy,all.map(d=>[d.target,d.name,d.roomLabel,d.typeLabel,d.readOnly])]);if(signature===painted)return;painted=signature;enabled.checked=settings.enabled;list.replaceChildren();
  if(!all.length){const p=document.createElement('p');p.textContent='Associa os Shelly nas definições de equipamentos para escolher as ações.';list.append(p)}
  for(const item of all){
   const row=document.createElement('section');row.className='presence-rule-device';row.dataset.target=item.target;row.dataset.name=item.name;row.dataset.room=item.roomLabel;row.dataset.type=item.typeLabel;row.dataset.editable=String(!item.readOnly);if(isTree(item))row.dataset.tree='true';
   const title=document.createElement('strong');title.textContent=item.name;row.append(title);
   const meta=document.createElement('small');meta.className='presence-rule-meta';meta.textContent=item.roomLabel+' · '+item.typeLabel;row.append(meta);
   const badge=document.createElement('span');badge.className='presence-rule-badge';badge.textContent='Com ações de presença';badge.hidden=true;row.append(badge);
   if(item.readOnly){const p=document.createElement('p');p.textContent=item.role==='cover'?'Estore: não tem ação de ligar/desligar neste menu.':'Associação de leitura ou sem saída de ligar/desligar disponível.';row.append(p);list.append(row);continue}
   for(const [when,text]of [['away','Quando a casa fica vazia'],['home','Quando alguém regressa']]){
    const label=document.createElement('label'),name=document.createElement('span'),select=document.createElement('select');name.textContent=text;select.dataset.when=when;
    select.setAttribute('aria-label',text+' · '+item.name);
    for(const [value,title]of [['keep','Não alterar'],['off','Desligar'],['on','Ligar']])select.add(new Option(title,value));
    const rule=settings.rules.find(r=>r.target===item.target&&r.when===when);select.value=isTree(item)&&legacy?(when==='home'?'on':'off'):rule?(rule.on?'on':'off'):'keep';label.append(name,select);row.append(label);
   }
   if(isTree(item)&&legacy){const p=document.createElement('p');p.className='presence-rule-tree-note';p.textContent='Modo próprio da árvore ativo. Alterar estas ações e guardar substitui esse modo pelas regras deste menu.';row.append(p)}
   highlight(row);list.append(row);
  }
  arrange();
  const unavailable=settings.rules.filter(r=>!all.some(d=>d.target===r.target));
  if(unavailable.length){const p=document.createElement('p');p.dataset.presenceNotice='true';p.textContent=unavailable.length+' regra(s) aguardam a associação original do Shelly. Não serão aplicadas a outro equipamento.';list.append(p)}
  status.textContent=engine.message();
 }
 function apply(value,publish=false,takeTree=false){
  const clean=C.validate(value),same=JSON.stringify(settings)===JSON.stringify(clean);if(same&&!takeTree)return;
  try{localStorage.setItem(storageKey,JSON.stringify(clean))}catch{status.textContent='Não foi possível guardar as regras neste navegador.';return}
  settings=clean;
  if(takeTree){window.CasaChristmasTree?.applySharedAutomation(false);window.dispatchEvent(new CustomEvent('housepreferencechange',{detail:{setting:'christmas-tree-presence',value:false}}))}
  if(publish&&!same)window.dispatchEvent(new CustomEvent('housepreferencechange',{detail:{setting:'presence-rules',value:clean}}));
  paint();void engine.run();
 }
 form.addEventListener('change',event=>{dirty=true;const row=event.target.closest('.presence-rule-device');if(row){if(row.dataset.tree)row.dataset.treeEdited='true';highlight(row)}status.textContent='Alterações por guardar.'});
 form.addEventListener('submit',event=>{
  event.preventDefault();const visible=[...list.querySelectorAll('[data-editable=true]')],legacy=legacyTree(),editedTree=visible.some(r=>r.dataset.treeEdited==='true');
  const edited=visible.filter(r=>!r.dataset.tree||!legacy||r.dataset.treeEdited==='true'),targets=new Set(edited.map(r=>r.dataset.target));
  const rules=settings.rules.filter(r=>!targets.has(r.target));
  for(const row of edited)for(const select of row.querySelectorAll('select'))if(select.value!=='keep')rules.push({target:row.dataset.target,when:select.dataset.when,on:select.value==='on'});
  dirty=false;apply({version:1,enabled:enabled.checked,rules},true,legacy&&editedTree);paint();status.textContent='Regras guardadas.';
 });
 box.querySelector('[data-cancel]').addEventListener('click',()=>{dirty=false;painted='';paint()});
 function refresh(){if(host.querySelector('.presence-history-shortcuts')&&host.lastElementChild!==box)host.append(box);paint();void engine.run()}
 window.CasaPresenceRules={applyShared:value=>apply(value),snapshot:()=>C.validate(settings),devices};
 for(const name of ['presencechange','energychange','shellychange','sharedpreferencesapplied','roomnameschange','christmastreechange'])window.addEventListener(name,refresh);
 document.getElementById('presence-settings-group')?.addEventListener('toggle',refresh);
 setInterval(()=>{if(!document.hidden||window.CasaPresence?.automationSnapshot?.().emitter)refresh()},10000);
 refresh();
})();
