from pathlib import Path
import json,sys
src=Path(__file__).resolve().parents[1];out=Path(sys.argv[1]);before=Path(sys.argv[2]).read_text() if len(sys.argv)>2 else None
css=(src/'meteo-src/style.css').read_text()
markup='''<div class="meteo-app"><main class="focus-view"><header class="hero has-bedroom-climate has-activity has-home-presence" data-activity-rows="1"><div class="date"><span>Quarta-Feira</span><p>9 de dezembro de 2026</p></div><div class="clock"><span>18:16</span></div><div class="location"><h1>Figueira da Foz</h1></div><div class="current-summary" style="--weather-reading-height:180px"><div class="current-weather-symbol"><svg class="weather-icon" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#bfd8ee"/></svg></div><div class="weather-reading"><div class="temperature">12°</div><div class="real-temperature"><span>Real</span><strong>10,9 °C</strong></div><div class="condition"><h2>Céu limpo</h2><p>Sensação de 10°</p><p>Máx. 16° · Mín. 5°</p></div></div></div><div class="sun-times"><span>07:45</span><i></i><span>17:09</span></div><div class="home-presence"><span>Em casa</span><button class="home-presence-person">Gui</button></div><section class="glass bedroom-climate"><div class="bedroom-climate-heading">Quarto principal · Ambiente interior</div><div class="bedroom-climate-values"><div class="bedroom-climate-value"><div><strong>15,4 °C</strong><span>Temperatura</span></div></div><div class="bedroom-climate-value"><div><strong>75,5 %</strong><span>Humidade</span></div></div></div></section><div class="meteo-activity"><div class="meteo-activity-row"><button class="meteo-activity-device">Árvore de Natal · há 26 min</button><button class="meteo-activity-device">Máquina da roupa · há 4h 33m</button></div></div></header></main></div>'''
check=r'''
window.checkPromise=(async()=>{
const assert=(v,m)=>{if(!v)throw Error(m)},sheet=document.querySelector('style');
const read=()=>{const clock=document.querySelector('.clock'),temperature=document.querySelector('.temperature'),symbol=document.querySelector('.current-weather-symbol'),date=document.querySelector('.date'),location=document.querySelector('.location'),r=e=>{const x=e.getBoundingClientRect();return {x:x.x,y:x.y,w:x.width,h:x.height,b:x.bottom}};return {clock:parseFloat(getComputedStyle(clock).fontSize),temperature:parseFloat(getComputedStyle(temperature).fontSize),symbol:r(symbol),time:r(clock),date:r(date),location:r(location)}};
const apply=async text=>{sheet.textContent=text;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return read()};
// Unknown units reproduce the unsupported-dvh parser/computed-value failure without a device spoof.
const unsupported=text=>text.replace(/@supports \(height: 100dvh\)/g,'@supports (height: 100notavh)').replace(/([\d.]+)dvh/g,'$1notavh');
let broken=null;if(BEFORE){broken=await apply(unsupported(BEFORE));assert(broken.clock<40&&broken.temperature<40,'baseline reproduces tiny clock and forecast temperature');}
const legacy=await apply(unsupported(CSS));
assert(legacy.clock>=Math.min(110,innerHeight*.14,innerWidth*.25),'legacy clock is enlarged');
assert(legacy.temperature>=45,'forecast temperature remains prominent');
assert(legacy.symbol.w<=innerWidth*.36+1&&legacy.symbol.h<=innerHeight*.20+1,'weather icon stays contained');
assert(legacy.time.w<=innerWidth&&legacy.date.b<=legacy.time.y+1&&legacy.time.b<=legacy.location.y+1,'clock fits on its own row without city/date overlap');
const modern=await apply(CSS);
if(BEFORE){const original=await apply(BEFORE);for(const field of ['clock','temperature'])assert(Math.abs(original[field]-modern[field])<.1,'modern typography unchanged '+field);}
// Check the main view too: only focus layout needs the compatibility correction.
const main=document.querySelector('main');main.classList.remove('focus-view');const normal=await apply(CSS);
if(BEFORE){const original=await apply(BEFORE);assert(original.clock===normal.clock&&original.temperature===normal.temperature,'main-view font sizes unchanged');}
main.classList.add('focus-view');await apply(unsupported(CSS));
return JSON.stringify({viewport:[innerWidth,innerHeight],broken,legacy,modern,normalClock:normal.clock,noOverlap:true});
})();
'''
html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style></style>'+markup+'<script>'+check.replace('BEFORE',json.dumps(before)).replace('CSS',json.dumps(css))+'</script>'
out.write_text(html)
