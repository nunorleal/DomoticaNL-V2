from pathlib import Path
import sys,json
src=Path(__file__).resolve().parents[1];out=Path(sys.argv[1]);actual=src;mode=sys.argv[2] if len(sys.argv)>2 else 'native'
html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+''.join((actual/f).read_text() for f in ['style.css','settings-display.css'])+(src/'screen-awake.css').read_text()+'\n#settings-dialog{width:min(500px,90vw);padding:24px}.row-check{width:24px;height:24px}</style><dialog id="settings-dialog"><h2>Definições</h2><div class="settings-sections">Opções da casa</div></dialog>'
if 'Domotica' in str(src):html+='<section id="plant-display-settings" hidden><span class="row-check">✓</span></section>'
html+='''<script>window.errors=[];addEventListener('error',e=>errors.push(e.message));const values=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)}});window.fakeLocks=[];const fakeWake={request:async type=>{if(type!=='screen')throw Error('wrong lock');const lock=new EventTarget();lock.released=false;lock.release=async()=>{lock.released=true;lock.dispatchEvent(new Event('release'))};fakeLocks.push(lock);return lock}};</script>'''
html+='<script>Object.defineProperty(navigator,"wakeLock",{value:' + ('fakeWake' if mode=='native' else 'undefined')+'});</script>'
for f in ['screen-awake-core.js','screen-awake.js']:html+='<script>'+(src/f).read_text()+'</script>'
check=r'''
window.checkPromise=(async()=>{
const assert=(v,m)=>{if(!v)throw Error(m)},wait=async test=>{for(let i=0;i<80;i++){if(test())return;await new Promise(r=>setTimeout(r,30))}throw Error('timeout')};
const dialog=document.querySelector('dialog'),row=document.querySelector('.screen-awake-setting'),input=row.querySelector('input'),status=row.querySelector('small');dialog.showModal();
function toggle(){if(input){input.checked=!input.checked;row.dispatchEvent(new Event('change'))}else row.click()}
assert(row.textContent.includes('Manter ecrã sempre ativo'),'setting named correctly');toggle();
if(MODE==='native'){
 await wait(()=>status.textContent.includes('Ativo · Wake Lock'));assert(fakeLocks.length===1,'native request used');await fakeLocks[0].release();assert(status.textContent.includes('Libertado'),'real release shown');window.dispatchEvent(new Event('focus'));await wait(()=>fakeLocks.length===2);await wait(()=>status.textContent.includes('Ativo · Wake Lock'));
}else{
 await wait(()=>status.textContent.includes('Alternativa silenciosa'));
 const video=document.querySelector('video');assert(video&&!video.controls&&video.playsInline,'inline fallback present without controls');assert(video.querySelectorAll('source').length===2,'local codec fallbacks');assert([...video.querySelectorAll('source')].every(s=>s.getAttribute('src').startsWith('assets/awake-silent.')),'no external media');
 assert(!status.textContent.includes('Ativo · Wake Lock'),'playback is not falsely reported as native lock');
}
const deviceKey=[...values.keys()][0];assert(values.size===1&&/^casa-device-screen-awake-(t2|duplex)-v1$/.test(deviceKey)&&values.get(deviceKey)==='1','only device preference persisted');toggle();await wait(()=>status.textContent.includes('Desativado'));assert(values.get(deviceKey)==='0','disable persisted');
if(MODE==='native')assert(fakeLocks.at(-1).released,'disabled releases sentinel');else assert(document.querySelector('video').paused,'disabled pauses fallback');
assert(errors.length===0,'no JS errors');return JSON.stringify({mode:MODE,setting:true,localOnly:true,status:true,released:true});
})();
'''
html+='<script>'+check.replace('MODE',json.dumps(mode))+'</script>';out.write_text(html)
