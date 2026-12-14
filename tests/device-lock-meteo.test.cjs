const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../meteo.js'),'utf8');
function block(name){const start=source.indexOf(' function '+name+'(');assert(start>=0);const end=source.indexOf('\n }',start);return source.slice(start,end+3)}
test('Actual Meteo home function refuses navigation until guard permits it',()=>{
 let locked=true,pending,calls=0;
 const context={window:{CasaDeviceLock:{guard(action){if(!locked)return true;pending=action;return false}},dispatchEvent(){}},Event:class{},setMeteoVisible:()=>calls++,enteredFromFloor:false,savedDialogs:[],lastFocus:null};
 vm.createContext(context);vm.runInContext(block('allowed').split('\n function home')[0]+ '\n'+block('home')+'\nthis.go=home;',context);
 assert.equal(context.go(false),false);assert.equal(calls,0);locked=false;pending();assert.equal(calls,1);
 delete context.window.CasaDeviceLock;context.go(false);assert.equal(calls,2);
});
test('Idle callback arms before Meteo opens; disabled lock keeps normal behaviour',()=>{
 const match=source.match(/onIdle:(\(\)=>\{window\.CasaDeviceLock\?\.arm\(\);open\(\)\})/);assert(match);const calls=[],context={window:{CasaDeviceLock:{arm:()=>calls.push('lock')}},open:()=>calls.push('meteo')};vm.createContext(context);vm.runInContext('this.idle='+match[1],context);context.idle();assert.deepEqual(calls,['lock','meteo']);delete context.window.CasaDeviceLock;context.idle();assert.equal(calls.at(-1),'meteo');
});
