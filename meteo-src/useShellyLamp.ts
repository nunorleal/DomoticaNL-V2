import { useEffect, useRef, useState } from "react";
import Intent from "../power-intent-core.js";
import { bridge } from "./bridge";
const unavailable = {configured:false,state:null,busy:false,error:"Abra a MeteoNL através da Casa NL."};
export function useShellyLamp() {
 const intent=useRef(Intent.create()),sending=useRef(false);
 const read=()=>{const source=bridge?.lamp()??unavailable,view=intent.current.view(source.state?.on,!!source.pending);return {...source,displayOn:view.value,pending:view.pending||source.pending,busy:source.busy||view.pending};};
 const [lamp,setLamp]=useState(read);
 useEffect(()=>{const timer=window.setInterval(()=>setLamp(read()),500);return ()=>clearInterval(timer)},[]);
 return {...lamp,toggle:async()=>{
  const source=bridge?.lamp();if(sending.current||source?.busy||source?.pending)return;
  const optimistic=source?.configured&&source.ready&&typeof source.state?.on==='boolean';
  if(optimistic&&!intent.current.start(!source.state.on))return;
  sending.current=true;setLamp(read());
  try{await new Promise(resolve=>window.setTimeout(resolve,16));await bridge?.toggleLamp();intent.current.finish()}
  catch{intent.current.fail()}
  finally{sending.current=false;setLamp(read())}
 }};
}
export type ShellyLamp = ReturnType<typeof useShellyLamp>;
