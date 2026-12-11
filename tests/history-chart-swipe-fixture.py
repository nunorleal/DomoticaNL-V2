from pathlib import Path
import sys,json
src=Path(__file__).resolve().parents[1];out=Path(sys.argv[1]);actual=src
names=['energy-history.js','sensor-history-view.js','presence-history-view.js'];blocks=[]
for f in names:
 s=(src/f).read_text();start=s.index(' // Horizontal touch gestures');click=s.index("dialog.addEventListener('click',event=>{if(event.detail>0&&performance.now()<swipeClickUntil)",start);end=s.index('},true);',click)+len('},true);');blocks.append(s[start:end])
css=''.join((src/f).read_text() for f in ['energy-history.css','sensor-history.css','presence-history.css'])
html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'\nbody{font-family:system-ui}dialog{min-width:300px}dialog svg{height:170px;width:100%}.history-chart{height:174px}.history-bar{min-height:100px}</style><script>'+(actual/'energy-history-core.js').read_text()+'</script>'
check=r'''
window.checkPromise=(async()=>{
const assert=(v,m)=>{if(!v)throw Error(m)},frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),results=[];
for(let i=0;i<3;i++){
 const id=['energy','sensor','presence'][i],dialog=document.createElement('dialog');dialog.id=id+'-history-dialog';
 const chart=i===1?'<div class="sensor-history-charts"><section class="sensor-history-chart"><svg viewBox="0 0 300 170"><circle cx="150" cy="85" r="8" role="button" tabindex="0"/></svg></section></div>':i===2?'<div class="presence-timeline"><button type="button" style="width:100%;height:100px">Em casa</button></div>':'<div class="history-chart-scroll"><div class="history-chart"><button type="button" class="history-bar"><span class="history-bar-track"><i style="height:80%"></i></span></button></div></div>';
 dialog.innerHTML='<header><button type="button" id="history-previous" data-previous>Anterior</button><strong data-date></strong><button type="button" id="history-next" data-next>Seguinte</button></header>'+chart+'<p data-selection>Seleção</p><input type="date">';document.body.append(dialog);
 let period='day',date='2026-12-09',selections=0,steps=0;
 const K=CasaEnergyHistoryCore,paint=()=>{dialog.querySelector('[data-date]').textContent=date;dialog.querySelector('[data-next]').disabled=K.range(period,date).end>='2026-12-10'},shift=direction=>{if(direction>0&&dialog.querySelector('[data-next]').disabled)return;date=K.shift(period,date,direction);steps++;paint()};
 dialog.querySelector('[data-previous]').addEventListener('click',()=>shift(-1));dialog.querySelector('[data-next]').addEventListener('click',()=>shift(1));
 new Function('dialog','shift',BLOCKS[i])(dialog,shift);
 const point=dialog.querySelector(i===1?'circle':i===2?'.presence-timeline button':'.history-bar');point.addEventListener('click',()=>selections++);
 let capture=null,startTarget=null;
 // A touch point/bar initially owns implicit capture. Moving it to the dialog
 // dispatches lostpointercapture on that child and bubbles through the dialog.
 dialog.hasPointerCapture=pointer=>capture===pointer;
 dialog.setPointerCapture=pointer=>{capture=pointer;startTarget.dispatchEvent(new PointerEvent('lostpointercapture',{bubbles:true,pointerId:pointer}))};
 dialog.releasePointerCapture=pointer=>{capture=null;dialog.dispatchEvent(new PointerEvent('lostpointercapture',{bubbles:true,pointerId:pointer}))};
 dialog.showModal();await frame();
 function pointer(type,target,x,y,extra={}){target.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:1,isPrimary:true,pointerType:'touch',clientX:x,clientY:y,...extra}))}
 function swipe(dx,dy=0){const r=point.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;startTarget=point;pointer('pointerdown',point,x,y);pointer('pointermove',point,x+dx,y+dy);pointer('pointerup',dialog,x+dx,y+dy)}
 for(const p of ['day','week','month','year']){
  period=p;date='2026-11-09';paint();const before=date;swipe(90);assert(date===K.shift(p,before,-1),id+' right swipe from chart must change '+p);swipe(-90);assert(K.range(p,date).start===K.range(p,before).start,id+' left swipe returns '+p);
 }
 const before=date,count=steps;swipe(3,90);assert(date===before&&steps===count,id+' vertical gesture does not change date');
 const r=point.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
 startTarget=point;pointer('pointerdown',point,x,y);pointer('pointerup',point,x,y);const tap=new MouseEvent('click',{bubbles:true,cancelable:true,detail:1});point.dispatchEvent(tap);assert(selections===1&&!tap.defaultPrevented,id+' tap still selects graph value');
 swipe(90);const afterSwipe=new MouseEvent('click',{bubbles:true,cancelable:true,detail:1});point.dispatchEvent(afterSwipe);assert(afterSwipe.defaultPrevented&&selections===1,id+' swipe suppresses accidental selection');
 startTarget=point;pointer('pointerdown',point,x,y);pointer('pointermove',point,x+20,y);capture=null;pointer('lostpointercapture',dialog,x+20,y);const lost=date;pointer('pointerup',dialog,x+100,y);assert(date===lost,id+' actual lost dialog capture cancels');
 startTarget=point;pointer('pointerdown',point,x,y);pointer('pointerdown',point,x+5,y,{pointerId:2,isPrimary:false});pointer('pointerup',dialog,x+100,y);assert(date===lost,id+' second touch cancels swipe for pinch');
 period='day';date='2026-12-10';paint();swipe(-90);assert(date==='2026-12-10',id+' cannot navigate into future');
 const scroller=dialog.querySelector('.history-chart-scroll,.sensor-history-chart svg,.presence-timeline');assert(getComputedStyle(scroller).touchAction.includes('pan-y')&&!getComputedStyle(scroller).touchAction.includes('pan-x'),id+' nearest scroller reserves horizontal gesture');
 results.push({history:id,chartSwipe:true,tap:true,verticalPreserved:true,periods:4,implicitCaptureTransfer:true});dialog.close();dialog.remove();
}
return JSON.stringify(results);
})();
'''
html+='<body><script>'+check.replace('BLOCKS',json.dumps(blocks))+'</script>';out.write_text(html)
