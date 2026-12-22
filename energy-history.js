/* Read-only local history viewer shared by both houses. */
(function(){'use strict';const C=window.CasaEnergyHistoryCore,D=window.CasaDailyEnergy,icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3v17h17M8 16v-5m5 5V6m5 10V9"/></svg>',fmt=v=>v===null?'':v.toLocaleString('pt-PT',{maximumFractionDigits:3})+' kWh';
 const dialog=document.createElement('dialog');dialog.id='energy-history-dialog';dialog.className='energy-history-dialog';dialog.setAttribute('aria-labelledby','energy-history-title');dialog.innerHTML='<header class="history-header"><div><span class="history-eyebrow">CONSUMOS · HISTÓRICO LOCAL</span><h2 id="energy-history-title"></h2></div><button class="energy-history-close" type="button" aria-label="Fechar histórico">×</button></header><div class="history-periods" role="group" aria-label="Período do histórico">'+[['day','Dia'],['week','Semana'],['month','Mês'],['year','Ano'],['billing','Faturação']].map(([p,l])=>'<button type="button" data-history-period="'+p+'" aria-pressed="false">'+l+'</button>').join('')+'</div><div class="history-navigation"><button type="button" id="history-previous" aria-label="Período anterior">‹</button><strong id="history-range" aria-live="polite"></strong><button type="button" id="history-next" aria-label="Período seguinte">›</button></div><label class="history-date">Ir para a data<input type="date" id="history-date"></label><form id="history-billing" class="history-billing" hidden aria-label="Intervalo de faturação"><label>Início<input type="date" id="history-billing-start" required></label><label>Fim<input type="date" id="history-billing-end" required></label><button type="submit">Aplicar</button><p id="history-billing-error" role="alert" hidden></p></form><div class="history-totals"><div><span>Total registado no período</span><strong id="history-total"></strong><small id="history-coverage"></small></div><div><span>Desde o primeiro registo disponível</span><strong id="history-available"></strong><small id="history-first"></small></div></div><div class="history-chart-options" id="history-chart-options" role="group" aria-label="Tipo de gráfico diário" hidden><button type="button" data-history-chart="bars" aria-pressed="false">Barras</button><button type="button" data-history-chart="line" aria-pressed="true">Linhas</button></div><p id="history-hour-info" class="history-hour-info" role="status" hidden></p><div class="history-chart-scroll"><div class="history-chart" id="history-chart" role="group" aria-label="Consumos registados por data"></div></div><p id="history-selection" class="history-selection" role="status"></p><details class="history-values"><summary>Ver valores do período</summary><table><caption class="history-sr-only">Consumo e qualidade do registo por data</caption><thead><tr><th>Data</th><th>Consumo</th><th>Registo</th></tr></thead><tbody id="history-values"></tbody></table></details><p class="history-explanation" id="history-explanation"></p><p class="history-footnote">Dados recolhidos por esta app · até 400 dias por aparelho. Incluídos no backup JSON. Dias sem dados não contam como consumo zero.</p>';document.body.append(dialog);
 const $=id=>document.getElementById(id);let context=null,period='month',anchor='',billingRange=null,billingMonth=0,selected=null,trigger=null,chartMode='line';
 function data(){return context?D.history(context.role,context.id,undefined,undefined,true):null}
 function describe(b){return b.future?'Por registar':b.value===null?'Sem registo':b.intraday?(b.estimated?'Parcial · inclui repartições estimadas':'Registo parcial'):b.interrupted?'Registo incompleto':'Registado'}
 function bucketLabel(b){return b.intraday?b.fullLabel:b.start===b.end?C.label(b.start,{day:'2-digit',month:'2-digit',year:'numeric'}):C.label(b.start,{month:'long',year:'numeric'})}
 function drawLine(chart,model){
  const ns='http://www.w3.org/2000/svg',width=Math.max(280,chart.clientWidth||560),height=200,left=48,right=width-16,top=22,bottom=160;
  const create=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n};
  const svg=create('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':'Consumo em kWh por intervalo de 30 minutos'});svg.classList.add('energy-intraday-line');
  const max=Math.max(.01,...model.buckets.map(b=>(b.value??0)*1.1)),y=value=>bottom-value/max*(bottom-top),x=i=>left+i/(model.buckets.length-1)*(right-left);
  for(const value of [0,max/2,max]){svg.append(create('line',{x1:left,x2:right,y1:y(value),y2:y(value),class:'energy-line-grid'}));const text=create('text',{x:left-6,y:y(value)+4,'text-anchor':'end'});text.textContent=value.toLocaleString('pt-PT',{maximumFractionDigits:3});svg.append(text)}
  let points=[];const line=()=>{if(points.length>1)svg.append(create('polyline',{points:points.join(' '),class:'energy-line-path'}));points=[]};
  model.buckets.forEach((b,i)=>{if(b.value===null){line();return}points.push(x(i)+','+y(b.value));const circle=create('circle',{cx:x(i),cy:y(b.value),r:3.5,tabindex:0,role:'button','data-bucket':b.id,'aria-label':b.fullLabel+' · '+fmt(b.value)});const choose=()=>{selected=b.id;showSelection(model)};circle.addEventListener('click',choose);circle.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose()}});svg.append(circle)});line();
  const indices=[0,Math.floor((model.buckets.length-1)/2),model.buckets.length-1];
  for(const i of indices){const text=create('text',{x:x(i),y:185,'text-anchor':'middle'});text.textContent=model.buckets[i].label;svg.append(text)}chart.append(svg);
 }
 function drawChart(model,billing){
  const hourly=period==='day',line=hourly&&chartMode==='line',chart=$('history-chart');chart.replaceChildren();chart.classList.toggle('is-line',line);chart.classList.toggle('is-intraday',hourly);chart.style.setProperty('--history-columns',model.buckets.length);chart.style.minWidth=hourly?'0':(model.buckets.length*(billing?42:25))+'px';chart.setAttribute('aria-label',hourly?'Consumo por intervalo de 30 minutos':'Consumos registados por data');
  const max=Math.max(0,...model.buckets.map(b=>b.value??0)),tbody=$('history-values');tbody.replaceChildren();
  dialog.querySelector('.history-values th').textContent=hourly?'Hora (Lisboa)':'Data';
  model.buckets.forEach((b,index)=>{
   const date=bucketLabel(b),quality=describe(b);
   if(!line){const button=document.createElement('button');button.type='button';button.className='history-bar '+(b.value===null?'is-missing':b.value===0?'is-zero':'has-value')+(b.interrupted?' is-interrupted':'');button.setAttribute('aria-label',date+' · '+(b.value===null?quality:fmt(b.value)+' · '+quality));button.title=button.getAttribute('aria-label');button.dataset.bucket=b.id;const track=document.createElement('span');track.className='history-bar-track';const fill=document.createElement('i');fill.style.height=(b.value===null?0:b.value===0?2:Math.max(2,b.value/(max||1)*100))+'%';track.append(fill);const label=document.createElement('span');label.className='history-bar-label';label.textContent=!hourly||index%8===0||index===model.buckets.length-1?b.label:'';button.append(track,label);button.addEventListener('click',()=>{selected=b.id;showSelection(model)});chart.append(button)}
   const tr=document.createElement('tr');for(const value of [date,b.value===null?'—':fmt(b.value),quality]){const cell=document.createElement('td');cell.textContent=value;tr.append(cell)}tbody.append(tr);
  });if(line)drawLine(chart,model);
 }
 function render(){if(!context)return;const today=window.CasaDailyEnergyCore.day(Date.now()),billing=period==='billing',model=C.series(data(),period,billing?C.shiftBilling(billingRange,billingMonth):anchor,today);
  const hourly=period==='day';if(hourly)Object.assign(model,C.intraday(data(),anchor));
  $('history-chart-options').hidden=!hourly;$('history-hour-info').hidden=!hourly;dialog.querySelectorAll('[data-history-chart]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.historyChart===chartMode)));
  if(hourly)$('history-hour-info').textContent='kWh por intervalo de 30 minutos · hora de Lisboa. '+(model.peak?'Maior consumo registado: '+model.peak.fullLabel+' · '+fmt(model.peak.value)+'. ':model.observedSlots?'Sem consumo positivo nos intervalos registados. ':'Sem detalhe horário disponível neste dia. ')+(model.unassigned>0?'Sem hora atribuída: '+fmt(model.unassigned)+'. ':'');
  $('history-billing').hidden=!billing;
  $('history-date').closest('label').hidden=billing;
  $('energy-history-title').textContent=context.title;$('history-range').textContent=model.label;$('history-total').textContent=fmt(model.total);window.CasaEnergyCost?.display($('history-total'),context.role,context.id,model.start,model.end);$('history-available').textContent=fmt(model.availableTotal);$('history-first').textContent=model.firstDay?'Desde '+C.label(model.firstDay,{day:'2-digit',month:'2-digit',year:'numeric'})+' · '+model.availableDays+' dias com registo':'Ainda não há intervalos de consumo registados.';$('history-coverage').textContent=model.observedDays+' de '+model.expectedDays+' '+(model.expectedDays===1?'dia':'dias')+' até à data com registo'+(model.buckets.some(b=>b.interrupted)?' · inclui registos incompletos':'');$('history-date').max=today;$('history-date').value=anchor;$('history-next').disabled=!billing&&model.end>=today;dialog.querySelectorAll('[data-history-period]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.historyPeriod===period)));
  drawChart(model,billing);
  $('history-explanation').textContent=(hourly?'O total diário pode ser superior à soma do gráfico, se houver consumo sem hora atribuída. As lacunas não são zeros. Intervalos curtos que atravessam meias horas podem incluir repartição proporcional estimada. ':'')+'Os totais são a soma dos intervalos observados, não o histórico oficial da Shelly Cloud. Leituras em falta, reposições do contador e intervalos que atravessam a meia-noite podem deixar o registo incompleto.';showSelection(model);
 }
 function showSelection(model){const b=model.buckets.find(b=>b.id===selected);$('history-selection').textContent=b?bucketLabel(b)+' · '+(b.value===null?describe(b):fmt(b.value)+' · '+describe(b)):period==='day'?(model.observedSlots?'Toque '+(chartMode==='line'?'num ponto':'numa barra')+' para consultar o intervalo.':'Este dia não tem detalhe por horas. O total diário mantém-se disponível.'):model.total===null?'Sem dados registados neste período.':'Toque numa barra para consultar o valor.';dialog.querySelectorAll('[data-bucket]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.bucket===selected)))}

 function open(role,id,title,button){void window.CasaHistorySyncAccess?.refreshHistory?.();context={role,id,title};trigger=button;period='month';anchor=window.CasaDailyEnergyCore.day(Date.now());selected=null;render();if(window.CasaSettingsShell)window.CasaSettingsShell.open(dialog,{trigger:button});else dialog.showModal();dialog.querySelector('[data-history-period="month"]').focus()}
 function titleFor(node,role,id){const d=node.closest('dialog');if(role==='media'&&window.CasaMediaCore?.NAMES?.[id])return window.CasaMediaCore.NAMES[id];return d?.querySelector('h2')?.textContent?.trim()||'Consumo do dispositivo'}
 function shortcut(button,role,id,title){button.dataset.historyRole=role;button.dataset.historyId=id;button.dataset.historyTitle=title;button.setAttribute('aria-label','Histórico de consumo · '+title)}
 function make(){const b=document.createElement('button');b.type='button';b.className='energy-history-shortcut';b.innerHTML=icon+'<span>Histórico</span>';b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();open(b.dataset.historyRole,b.dataset.historyId,b.dataset.historyTitle,b)});return b}
 function attach(node,role,id=''){if(!node)return;const d=node.closest('dialog');if(!d||d===dialog)return;const block=node.closest('.device-consumption');let heading=(block||d).querySelector('.consumption-heading,.device-consumption-heading,.energy-consumption-head,.blind-consumption-heading');if(!heading){const h=[...d.querySelectorAll('h3')].find(h=>h.textContent.trim()==='Consumo');if(!h)return;heading=document.createElement('div');heading.className='history-consumption-heading';h.replaceWith(heading);heading.append(h)}heading.classList.add('has-energy-history');let button=heading.querySelector('.energy-history-shortcut');if(!button){button=make();heading.append(button)}shortcut(button,role,id,titleFor(node,role,id))}
 function attachInline(node,role,id,title){let b=node.nextElementSibling;if(b?.classList.contains('energy-cost-value'))b=b.nextElementSibling;if(!b?.classList.contains('energy-history-shortcut')){b=make();b.classList.add('history-inline');node.after(b)}shortcut(b,role,id,title);window.CasaEnergyCost?.today(node,role,id)}
 dialog.querySelector('.energy-history-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{if(trigger?.isConnected)trigger.focus({preventScroll:true})});let backdrop=false;dialog.addEventListener('pointerdown',e=>{const r=dialog.getBoundingClientRect();backdrop=e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)});dialog.addEventListener('pointercancel',()=>backdrop=false);dialog.addEventListener('click',e=>{if(backdrop&&e.target===dialog)dialog.close();backdrop=false});
 const billingForm=$('history-billing'),billingStart=$('history-billing-start'),billingEnd=$('history-billing-end'),billingError=$('history-billing-error');
 function clearBillingError(){billingError.hidden=true;billingError.textContent=''}
 function showBillingError(error){billingError.textContent=error.message;billingError.hidden=false}
 function fillBillingDates(range){billingStart.value=range.start;billingEnd.value=range.end}
 dialog.querySelectorAll('[data-history-period]').forEach(b=>b.addEventListener('click',()=>{
  const next=b.dataset.historyPeriod;
  if(next==='billing'&&period!=='billing'){
   billingRange??=C.range('month',anchor);
   fillBillingDates(C.shiftBilling(billingRange,billingMonth));
   clearBillingError();
  }
  period=next;selected=null;render();
 }));
 billingForm.addEventListener('input',clearBillingError);
 billingForm.addEventListener('submit',event=>{
  event.preventDefault();
  const next={start:billingStart.value,end:billingEnd.value};
  try{C.range('billing',next)}catch(error){showBillingError(error);return}
  billingRange=next;billingMonth=0;selected=null;clearBillingError();render();
 });
 function movePeriod(direction){
  if(period==='billing'){
   const nextMonth=billingMonth+direction;
   let nextRange;
   try{nextRange=C.shiftBilling(billingRange,nextMonth)}catch(error){showBillingError(error);return}
   billingMonth=nextMonth;
   fillBillingDates(nextRange);
   clearBillingError();
  }else{
   anchor=C.shift(period,anchor,direction);
  }
  selected=null;
  render();
 }
 $('history-previous').addEventListener('click',()=>movePeriod(-1));
 dialog.querySelectorAll('[data-history-chart]').forEach(button=>button.addEventListener('click',()=>{chartMode=button.dataset.historyChart;render()}));
 window.addEventListener('resize',()=>{if(dialog.open&&period==='day'&&chartMode==='line')render()});
 $('history-next').addEventListener('click',()=>movePeriod(1));$('history-date').addEventListener('change',()=>{try{C.range(period,$('history-date').value);if($('history-date').value>window.CasaDailyEnergyCore.day(Date.now()))return;anchor=$('history-date').value;selected=null;render()}catch{render()}});const backgroundPaint=window.CasaUIWork?.task(()=>{if(dialog.open)render()},{blocked:()=>window.CasaUIWork.editing(dialog)});dialog.addEventListener('close',()=>backgroundPaint?.cancel());dialog.addEventListener('focusout',()=>{if(dialog.open)backgroundPaint?.schedule()});for(const event of ['dailyenergychange','energycostchange'])window.addEventListener(event,()=>{if(dialog.open){if(backgroundPaint)backgroundPaint.schedule();else render()}});
 window.CasaEnergyHistory={attach,attachInline};document.querySelectorAll('[data-daily-history-role]').forEach(n=>attach(n,n.dataset.dailyHistoryRole,n.dataset.dailyHistoryId));
 // Horizontal touch gestures change the date window; vertical scroll and pinch zoom remain native.
 let swipe=null,swipeClickUntil=0;
 const releaseSwipe=id=>{if(dialog.hasPointerCapture?.(id))dialog.releasePointerCapture(id)};
 dialog.addEventListener('pointerdown',event=>{
  swipeClickUntil=0;
  if(swipe){releaseSwipe(swipe.id);swipe=null}
  if(!dialog.open||!event.isPrimary||!['touch','pen'].includes(event.pointerType)||(event.target.closest('button,input,select,textarea,summary,a,[contenteditable]')&&!event.target.closest('.history-chart,.presence-timeline,.presence-compare-lanes')))return;
  const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)return;
  swipe={id:event.pointerId,x:event.clientX,y:event.clientY,at:performance.now(),horizontal:false};
 },{passive:true});
 dialog.addEventListener('pointermove',event=>{
  if(!swipe||event.pointerId!==swipe.id)return;
  const x=Math.abs(event.clientX-swipe.x),y=Math.abs(event.clientY-swipe.y);
  if(!swipe.horizontal&&y>12&&y>x){const id=swipe.id;swipe=null;releaseSwipe(id);return}
  if(x>12&&x>y*1.4){swipe.horizontal=true;try{dialog.setPointerCapture(event.pointerId)}catch{}}
  if(swipe.horizontal&&event.cancelable)event.preventDefault();
 },{passive:false});
 dialog.addEventListener('pointerup',event=>{
  if(!swipe||event.pointerId!==swipe.id)return;
  const start=swipe;swipe=null;releaseSwipe(start.id);
  const x=event.clientX-start.x,y=event.clientY-start.y;
  if(Math.abs(x)<48||Math.abs(x)<Math.abs(y)*1.4||performance.now()-start.at>1500)return;
  swipeClickUntil=performance.now()+500;const button=dialog.querySelector(x<0?'#history-next':'#history-previous');if(button&&!button.disabled)button.click();
 });
 const cancelSwipe=()=>{const id=swipe?.id;swipe=null;if(id!==undefined)releaseSwipe(id)};
 dialog.addEventListener('pointercancel',cancelSwipe);dialog.addEventListener('lostpointercapture',event=>{
  // Moving implicit capture from a chart point/bar to the dialog also bubbles here.
  if(event.target===dialog&&!dialog.hasPointerCapture?.(event.pointerId))cancelSwipe();
 });dialog.addEventListener('close',cancelSwipe);
 dialog.addEventListener('click',event=>{if(event.detail>0&&performance.now()<swipeClickUntil){event.preventDefault();event.stopImmediatePropagation()}},true);

})();
