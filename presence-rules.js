/* Presence settings and explicit rules; all commands use the existing house adapter. */
(function(){
 'use strict';
 const C=window.CasaPresenceRulesCore,house=document.currentScript.dataset.house,t2=house==='t2',storageKey=(t2?'casa-nl-':'casa-leal-')+'presence-rules-v1';
 const host=document.getElementById('presence-settings-content');if(!host)return;
 let settings=C.empty(),dirty=false,painted='';try{settings=C.validate(JSON.parse(localStorage.getItem(storageKey)||'null'))}catch{}
 const box=document.createElement('details');box.className='presence-rule-settings';box.open=true;
 box.innerHTML='<summary>Automatizações de entrada e saída</summary><p>Escolhe o que cada Shelly faz quando a última pessoa sai ou quando a primeira regressa.</p><form><label class="presence-rule-enabled"><span>Ativar estas regras</span><input type="checkbox" name="enabled"></label><div class="presence-rule-devices"></div><button type="submit" class="primary-action">Guardar regras</button><button type="button" class="secondary-action" data-cancel>Cancelar alterações</button></form><p class="presence-rule-status" role="status"></p><p class="presence-rule-note">Só o emissor executa estas regras, com a app aberta e presenças recentes. «Por confirmar» não significa casa vazia. Cada ação é pedida uma vez por entrada ou saída, sem repetição automática.</p>';
 host.append(box);
 const form=box.querySelector('form'),list=box.querySelector('.presence-rule-devices'),status=box.querySelector('.presence-rule-status'),enabled=form.elements.enabled;
 const adapter=()=>window.CasaRoomPowerAdapter;
 function devices(){
  const a=adapter();if(!a)return [];
  let server='';try{server=t2?window.ShellyCore.activeConfig(JSON.parse(localStorage.getItem('casa-nl-shelly-cloud-v1')||'{}')).server:window.CasaShellySetup.activeSnapshot().server}catch{}
  const result=[],seen=new Set();
  for(const entry of a.entries()){
   if(!['light','heater','dehumidifier','fan','media','office','kitchen','appliance'].includes(entry.role))continue;
   if(entry.role==='kitchen'&&!['washer','dishwasher'].includes(entry.id)||entry.role==='appliance'&&['hob','oven','christmasTree'].includes(entry.id))continue;
   let control;try{control=a.control(entry)}catch{continue}if(!control?.configured)continue;
   let identity=entry.key;try{if(t2){const key=JSON.parse(entry.key);identity=JSON.stringify([key[0],key[1],key[3]])}else{const match=/^([a-f\d]+):(\d+):/i.exec(entry.key);if(!match)continue;identity=JSON.stringify([server,match[1].toLowerCase(),Number(match[2])])}}catch{continue}
   if(seen.has(identity))continue;seen.add(identity);
   const target=JSON.stringify([entry.role,String(entry.id),identity]);
   let room=entry.room;
   if(t2)room=window.CasaRoomNames?.get?.(room)||document.querySelector('[data-room="'+CSS.escape(String(entry.room))+'"]')?.dataset.name||room;
   else{const [floor,...parts]=String(entry.room).split(':');room=window.CasaRoomNames?.get(floor,parts.join(':'))||room}
   result.push({...entry,target,name:entry.role==='light'?(t2?entry.name:'Luz · '+room):entry.name});
  }
  return result;
 }
 const busy=()=>t2?!!window.CasaShelly?.isBusy():!!window.CasaCloudRead?.isBusy();
 const engine=C.create({config:()=>settings,presence:()=>window.CasaPresence?.automationSnapshot?.(),devices,control:e=>adapter()?.control(e),busy,
  authorize:async()=>!!window.CasaHistorySyncAccess?.ensureWriter&&await window.CasaHistorySyncAccess.ensureWriter(),changed:()=>{if(!dirty)status.textContent=engine.message()}});
 function paint(){
  if(dirty)return;const all=devices(),signature=JSON.stringify([settings,all.map(d=>[d.target,d.name])]);if(signature===painted)return;painted=signature;enabled.checked=settings.enabled;list.replaceChildren();
  if(!all.length){const p=document.createElement('p');p.textContent='Associa os Shelly nas definições de equipamentos para escolher as ações.';list.append(p)}
  for(const item of all){
   const row=document.createElement('section');row.className='presence-rule-device';row.dataset.target=item.target;
   const title=document.createElement('strong');title.textContent=item.name;row.append(title);
   for(const [when,text]of [['away','Quando a casa fica vazia'],['home','Quando alguém regressa']]){
    const label=document.createElement('label'),name=document.createElement('span'),select=document.createElement('select');name.textContent=text;select.dataset.when=when;
    select.setAttribute('aria-label',text+' · '+item.name);
    for(const [value,title]of [['keep','Não alterar'],['off','Desligar'],['on','Ligar']])select.add(new Option(title,value));
    const rule=settings.rules.find(r=>r.target===item.target&&r.when===when);select.value=rule?(rule.on?'on':'off'):'keep';label.append(name,select);row.append(label);
   }
   list.append(row);
  }
  const unavailable=settings.rules.filter(r=>!all.some(d=>d.target===r.target));
  if(unavailable.length){const p=document.createElement('p');p.textContent=unavailable.length+' regra(s) aguardam a associação original do Shelly. Não serão aplicadas a outro equipamento.';list.append(p)}
  status.textContent=engine.message();
 }
 function apply(value,publish=false){
  const clean=C.validate(value);if(JSON.stringify(settings)===JSON.stringify(clean))return;
  try{localStorage.setItem(storageKey,JSON.stringify(clean))}catch{status.textContent='Não foi possível guardar as regras neste navegador.';return}
  settings=clean;
  if(publish)window.dispatchEvent(new CustomEvent('housepreferencechange',{detail:{setting:'presence-rules',value:clean}}));
  paint();void engine.run();
 }
 form.addEventListener('change',()=>{dirty=true;status.textContent='Alterações por guardar.'});
 form.addEventListener('submit',event=>{
  event.preventDefault();const visible=[...list.querySelectorAll('[data-target]')],targets=new Set(visible.map(r=>r.dataset.target));
  const rules=settings.rules.filter(r=>!targets.has(r.target));
  for(const row of visible)for(const select of row.querySelectorAll('select'))if(select.value!=='keep')rules.push({target:row.dataset.target,when:select.dataset.when,on:select.value==='on'});
  dirty=false;apply({version:1,enabled:enabled.checked,rules},true);paint();status.textContent='Regras guardadas.';
 });
 box.querySelector('[data-cancel]').addEventListener('click',()=>{dirty=false;painted='';paint()});
 const tree=document.createElement('section');tree.className='presence-tree-setting';
 tree.innerHTML='<h3>Árvore de Natal</h3><label><span>Ligar com alguém em casa e desligar quando todos saem</span><input type="checkbox"></label><p>Usa o modo automático próprio da árvore.</p>';
 host.append(tree);const treeCheck=tree.querySelector('input');
 treeCheck.addEventListener('change',()=>{window.CasaChristmasTree?.applySharedAutomation(treeCheck.checked);window.dispatchEvent(new CustomEvent('housepreferencechange',{detail:{setting:'christmas-tree-presence',value:treeCheck.checked}}))});
 function refresh(){if(host.querySelector('.presence-history-shortcuts')&&host.lastElementChild!==tree)host.append(box,tree);treeCheck.checked=window.CasaChristmasTree?.snapshot?.().automaticPresence===true;paint();void engine.run()}
 window.CasaPresenceRules={applyShared:value=>apply(value),snapshot:()=>C.validate(settings),devices};
 for(const name of ['presencechange','energychange','shellychange','sharedpreferencesapplied'])window.addEventListener(name,refresh);
 document.getElementById('presence-settings-group')?.addEventListener('toggle',refresh);
 setInterval(()=>{if(!document.hidden||window.CasaPresence?.automationSnapshot?.().emitter)refresh()},10000);
 refresh();
})();
