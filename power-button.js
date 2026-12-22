/* Immediate button feedback, reconciled with the authoritative snapshot. */
(function(root){
 const C=typeof module==='object'&&module.exports?require('./power-intent-core.js'):root.CasaPowerIntent;
 const glyph='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v9m-5-7a9 9 0 1 0 10 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
 function bind(button,snapshot,property,command,labels){
  const intent=C.create();let timer=null;button.innerHTML=glyph;button.type='button';button.className='shelly-power-toggle';
  function update(d=snapshot()){
   const display=intent.view(d?.[property],!!d?.pending),value=display.value,known=typeof value==='boolean',pending=display.pending||!!d?.pending;
   if(!display.pending&&timer!==null){clearTimeout(timer);timer=null}
   button.dataset.power=value===true?'on':value===false?'off':'unknown';button.dataset.requestPending=String(display.pending);
   button.disabled=!d?.canControl||!known||!!d?.busy||pending;button.setAttribute('aria-pressed',known?String(value):'mixed');button.setAttribute('aria-busy',String(pending));
   button.setAttribute('aria-label',display.pending?'Pedido de '+(value?'ligar':'desligar')+' · a aguardar confirmação':pending?'A aguardar confirmação do Shelly':known?(value?labels.off:labels.on):'Estado por confirmar');button.title=button.getAttribute('aria-label');
  }
  button.addEventListener('click',()=>{
   const d=snapshot();if(!d?.canControl||d.busy||d.pending||typeof d[property]!=='boolean'||!intent.start(!d[property]))return;
   const target=!d[property];update();timer=setTimeout(()=>{intent.fail();update()},90000);timer?.unref?.();
   Promise.resolve().then(()=>command(target)).then(()=>{intent.finish();update()},()=>{intent.fail();update()});
  });
  update();return update;
 }
 root.CasaPowerButton={bind};
})(typeof window==='undefined'?globalThis:window);
