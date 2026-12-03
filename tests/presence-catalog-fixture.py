# All credentials, devices, persistence and transports are fictitious.
from pathlib import Path
import re,sys
def build(src,house):
 out=src
 html='''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;font:14px Arial;background:#e8f0f5}dialog{box-sizing:border-box;width:min(680px,95vw);max-height:92vh;overflow:auto;padding:20px}button{padding:10px} [hidden]{display:none!important}</style>'''
 for f in ['style.css','close-controls.css','settings-display.css','settings-shell.css','presence.css','presence-history.css']:
  html+='<style>'+(src/f).read_text()+'</style>'
 html+='<style>'+(out/'presence-rules.css').read_text()+'</style>'
 html+='''<header class="topbar"><div class="header-information"></div></header><dialog id="settings-dialog" class="settings-shell"><button id="close-settings" aria-label="Fechar">X</button><h2 id="settings-title">Definições</h2><details id="plant-display-settings"><summary><svg></svg>Planta</summary><div class="display-settings"><button class="settings-row"><span></span>Temperatura<span class="row-check"><svg viewBox="0 0 24 24"><path d="m4 12 5 5 11-11"/></svg></span></button></div></details><section><label>Tempo</label><select id="screensaver-delay"></select></section><section><select id="environment-mode"></select></section><details id="shelly-settings-group"><summary><svg></svg>Shelly</summary></details><div id="energy-settings-actions"></div><section class="backup-settings"><h3>Backup</h3></section></dialog><script>window.fetch=()=>Promise.reject(Error('Fixture blocks network'));{const values=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)}})}window.errors=[];addEventListener('error',e=>errors.push(e.message));window.CasaPresencePhotos={mount({group}){let d=document.createElement('details');d.innerHTML='<summary>Fotografias das presenças</summary>';group.append(d)}};window.CasaRoomNames={get:(...x)=>x.join(' ')};window.CasaSharedConfig={equal:(a,b)=>JSON.stringify(a)===JSON.stringify(b)};window.CasaVehiclePresenceCore={state:()=>({present:true})};window.CasaShelly={isBusy:()=>false,hasUnsavedChanges:()=>false,houseSnapshot:()=>({deviceRows:[{kind:'sensor',key:'living',room:'living',name:'Sensor da sala'}]}),christmasTreeSnapshot:()=>({configured:true,canControl:true,on:fake.treeOn}),consumptionSnapshot:()=>({key:JSON.stringify(['https://example.invalid','aabbccddeeed','auto',0])}),commandChristmasTree:async on=>{fake.treeCalls.push(on);fake.treeOn=on}};window.CasaCloudRead={isBusy:()=>false,appliancePowerSnapshot:()=>({configured:true,canControl:true,on:fake.treeOn}),commandAppliance:async(id,on)=>{fake.treeCalls.push(on);fake.treeOn=on}};window.CasaShellySetup={isDirty:()=>false,activeSnapshot:()=>({server:'https://example.invalid',christmasTree:{deviceId:'aabbccddeeed',channel:0},masterSensor:{deviceId:'aabbccddeee3',temperatureChannel:0,humidityChannel:0}})};window.ShellyCore={activeConfig:()=>({server:'https://example.invalid',ev:{relay:{deviceId:'aabbccddee04',channel:0}}})};window.fake={emitter:false,state:'away',on:true,calls:[],treeOn:true,treeCalls:[],legacy:true,legacyChanges:[]};window.CasaHistorySyncAccess={ensureWriter:async()=>fake.emitter};window.CasaRoomPowerAdapter={entries:()=>[{role:HOUSE==='t2'?'kitchen':'appliance',id:'boiler',room:HOUSE==='t2'?'balcony':'3:balcony-south',name:'Caldeira Bosch',key:HOUSE==='t2'?JSON.stringify(['https://example.invalid','aabbccddeee1','auto',0]):'aabbccddeee1:0:auto'},{role:HOUSE==='t2'?'kitchen':'appliance',id:'hob',room:HOUSE==='t2'?'kitchen':'3:kitchen',name:'Placa de indução',key:HOUSE==='t2'?JSON.stringify(['https://example.invalid','aabbccddeee2','emeter',0]):'aabbccddeee2:0:emeter'}, {role:'light',id:'master',room:HOUSE==='t2'?'master':'3:master',name:'Luz de teste',key:HOUSE==='t2'?JSON.stringify(['https://example.invalid','aabbccddeeff','switch',0]):'aabbccddeeff:0:switch'}],control:e=>e.id==='hob'?null:({configured:true,canControl:true,on:fake.on,command:async on=>{fake.calls.push(on);fake.on=on}})};window.CasaChristmasTree={snapshot:()=>({automaticPresence:fake.legacy,position:{floor:'3',room:'living'}}),applySharedAutomation:value=>{if(fake.legacy===value)return;fake.legacyChanges.push(value);fake.legacy=value}};</script>'''.replace('HOUSE',repr(house))
 for f in ['settings-menu.js','presence.js','presence-rules-core.js']:
  html+='<script>'+(out/f).read_text()+'</script>'
 html+='<script>CasaPresence.mount('+repr(house)+');CasaPresence.automationSnapshot=()=>({emitter:fake.emitter,checkedAt:Date.now(),people:[0,1,2].map(()=>({state:fake.state}))});</script>'
 html+='<script data-house="'+house+'">'+(out/'presence-rules.js').read_text()+'</script>'
 html+='<script>'+(out/'plant-settings-sync.js').read_text()+'</script>'
 html+='''<script>window.fakeDB={};window.fakeClient={from(table){const rows=fakeDB[table]||(fakeDB[table]=[]);return {select:()=>({eq:async()=>({data:rows,error:null})}),upsert:async batch=>{for(const r of batch){let i=rows.findIndex(x=>x.setting===r.setting);if(i<0)rows.push({...r});else rows[i]={...r}}return {error:null}}}}};window.fakeSync=CasaPlantSettingsSync.mount('HOUSE',document,window);fakeSync.connect(fakeClient,'TEST-ONLY');</script>'''.replace('HOUSE',house)
 html+='''<script>window.checkPromise=(async()=>{
 const wait=()=>new Promise(r=>setTimeout(r,80)),assert=(v,m)=>{if(!v)throw Error(m)};
 CasaSettingsMenu.openPresence();await wait();
 const box=document.querySelector('.presence-rule-settings'),form=box.querySelector('form'),table=box.querySelector('table'),find=name=>[...box.querySelectorAll('.presence-rule-device')].find(r=>r.dataset.name===name),lightRow=()=>[...box.querySelectorAll('.presence-rule-device')].find(r=>r.dataset.target.startsWith('["light"'));
 const group=(row,when)=>row.querySelector('[data-when='+when+']'),pick=(row,when,value)=>group(row,when).querySelector('[data-action='+value+']').click();
 assert(document.getElementById('settings-title').textContent==='Presenças','menu');
 assert([...table.querySelectorAll('thead th')].map(e=>e.textContent).join('|')==='Dispositivo|Quando a casa fica vazia|Quando alguém regressa','one header with three columns');
 assert(table.querySelectorAll('select').length===0,'no action dropdowns');
 assert([...table.querySelectorAll('.presence-rule-device')].every(e=>e.tagName==='TR'),'all devices are table rows');
 assert(table.querySelectorAll('.presence-rule-meta').length===0,'no repeated room/type subtitles');
 assert(table.querySelectorAll('.presence-rule-icon').length===table.querySelectorAll('.presence-rule-device').length,'one icon per device');
 assert(find('Caldeira Bosch').dataset.editable==='true','boiler included');
 assert(!find('Placa de indução'),'read-only EM is hidden');
 assert(![...box.querySelectorAll('.presence-rule-device')].some(r=>r.dataset.type==='Sensores'),'read-only sensors hidden');
 assert([...box.querySelectorAll('.presence-rule-device')].every(r=>r.dataset.editable==='true'&&r.querySelectorAll('[role=radiogroup]').length===2),'only actionable devices are shown');
 assert(box.querySelector('[data-tree]').classList.contains('has-presence-rule'),'legacy tree visible and highlighted');
 assert(group(box.querySelector('[data-tree]'),'home').dataset.value==='on','legacy tree choice preserved');
 assert(!form.elements.enabled.checked,'rules disabled by default');
 const first=group(lightRow(),'away').querySelector('[data-action=keep]');first.focus();
 first.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
 assert(group(lightRow(),'away').dataset.value==='on','arrow keyboard selects on');
 assert(document.activeElement.dataset.action==='on','keyboard focus follows selection');
 document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));
 assert(group(lightRow(),'away').dataset.value==='off','End selects off');
 pick(lightRow(),'home','on');
 assert(lightRow().classList.contains('has-presence-rule'),'configured row blue');
 assert(!find('Caldeira Bosch').classList.contains('has-presence-rule'),'unchanged row neutral');
 const order=box.querySelector('.presence-rule-order select');
 for(const value of ['name','type','room']){order.value=value;order.dispatchEvent(new Event('change'));assert(group(lightRow(),'away').dataset.value==='off'&&group(lightRow(),'home').dataset.value==='on','sorting preserves draft');const rows=[...table.querySelectorAll('.presence-rule-device')];if(value==='name')assert(rows.map(r=>r.dataset.name).join('|')===rows.map(r=>r.dataset.name).sort(new Intl.Collator('pt-PT',{numeric:true,sensitivity:'base'}).compare).join('|'),'alphabetical ordering')}
 assert(fake.calls.length===0&&fake.treeCalls.length===0,'edit/sort/keyboard sends no commands');
 box.querySelector('[data-cancel]').click();assert(group(lightRow(),'away').dataset.value==='keep','cancel restores saved choices');
 pick(lightRow(),'away','off');pick(lightRow(),'home','on');form.elements.enabled.checked=true;form.elements.enabled.dispatchEvent(new Event('change',{bubbles:true}));
 form.dispatchEvent(new Event('submit',{cancelable:true}));await wait();
 assert(fake.calls.length===0&&fake.legacy===true&&fake.legacyChanges.length===0,'saving receiver and other devices preserves tree mode');
 await fakeSync.sync();assert(fakeDB.casa_plant_preferences.some(r=>r.setting==='presence-rules'&&r.value.enabled),'rules saved to fake Supabase');
 CasaPresence.automationSnapshot=()=>({emitter:fake.emitter,checkedAt:Date.now(),people:[0,1,2].map(()=>({state:fake.state}))});
 fake.emitter=true;dispatchEvent(new Event('presencechange'));await wait();assert(JSON.stringify(fake.calls)==='[false]','away off');
 dispatchEvent(new Event('presencechange'));await wait();assert(fake.calls.length===1,'no repeat');
 fake.state='home';dispatchEvent(new Event('presencechange'));await wait();assert(JSON.stringify(fake.calls)==='[false,true]','arrival on');
 fake.state='unknown';dispatchEvent(new Event('presencechange'));await wait();assert(fake.calls.length===2&&fake.treeCalls.length===0,'unknown/legacy do not send commands');
 pick(box.querySelector('[data-tree]'),'home','keep');form.dispatchEvent(new Event('submit',{cancelable:true}));await wait();
 assert(fake.legacy===false&&JSON.stringify(fake.legacyChanges)==='[false]','explicit tree edit replaces legacy once');
 fake.state='away';dispatchEvent(new Event('presencechange'));await wait();assert(JSON.stringify(fake.treeCalls)==='[false]','tree uses native command once');
 let remote=fakeDB.casa_plant_preferences.find(r=>r.setting==='presence-rules');remote.value={...remote.value,enabled:false};remote.changed_at=Date.now()+10000;await fakeSync.sync();
 assert(CasaPresenceRules.snapshot().enabled===false&&fake.calls.length===3&&fake.treeCalls.length===1,'remote disable applies without commands');
 for(const g of table.querySelectorAll('[role=radiogroup]')){
  const buttons=[...g.querySelectorAll('[role=radio]')],selected=buttons.filter(b=>b.getAttribute('aria-checked')==='true');
  assert(selected.length===1&&buttons.filter(b=>b.tabIndex===0).length===1,'one selected and focusable choice');
  assert(buttons.filter(b=>getComputedStyle(b).backgroundColor!=='rgba(0, 0, 0, 0)').length===1,'only selected button has background');
  const chosen=selected[0],background=getComputedStyle(chosen).backgroundColor;
  if(chosen.dataset.action==='on')assert(background==='rgb(217, 239, 223)','selected on green');
  if(chosen.dataset.action==='off')assert(background==='rgb(248, 223, 220)','selected off red');
 }
 assert(table.tBodies.length===new Set([...table.querySelectorAll('.presence-rule-device')].map(r=>r.dataset.room)).size,'one semantic row group per room');
 const heights=[...table.querySelectorAll('.presence-rule-device')].map(r=>r.getBoundingClientRect().height);
 assert(heights.every(h=>h>=44&&h<=48.5),'rows between 44 and 48 px: '+heights.join(','));
 const scroll=box.querySelector('.presence-rule-scroll');assert(scroll.getBoundingClientRect().right<=innerWidth+1,'table scroll stays inside viewport');
 assert(document.documentElement.scrollWidth<=innerWidth+1,'no page overflow');
 assert(errors.length===0,'errors: '+errors.join(';'));
 box.querySelector('.presence-rule-scroll').scrollIntoView({block:'start'});
 return JSON.stringify({columns:3,rowHeights:heights,selectedOnlyBackground:true,keyboard:true,treeCalls:fake.treeCalls,calls:fake.calls,width:innerWidth,tableWidth:table.getBoundingClientRect().width,viewport:scroll.clientWidth,errors});
})();
</script>'''
 return html

if __name__=='__main__':
 src=Path(__file__).resolve().parents[1]
 house='duplex' if 'data-house="duplex"' in (src/'index.html').read_text() else 't2'
 Path(sys.argv[1]).write_text(build(src,house))
 print('Created isolated presence catalog fixture at',sys.argv[1])
