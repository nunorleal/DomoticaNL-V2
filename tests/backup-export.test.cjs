const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
async function check(dir,mode){
 const t2=!require(path.join(dir,'backup-core.js')).FORMAT,Crypto=require(path.join(dir,'backup-crypto.js'));
 const elements=new Map();const el=id=>{if(!elements.has(id))elements.set(id,{value:'',checked:false,hidden:false,textContent:'',classList:{toggle(){}},addEventListener(e,fn){this[e]=fn},click(){},append(){},prepend(){},remove(){}});return elements.get(id)};
 el('backup-include-cloud-key').checked=mode!=='without-keys';el('backup-password').value=el('backup-password-confirm').value='fixture-password';el(t2?'shelly-key':'cloud-key').value='FAKE-CLOUD';
 const cfg={key:mode==='receiver'?'':'FAKE-UNIFI',host:'fixture-console',site:'fixture-site',hostName:'Fixture',siteName:'Default',people:['Nuno','Joana','Gui'].map((name,i)=>({name,address:'192.0.2.'+(10+i),mac:''})),revision:1};
 let blob,downloaded=false,remembered=null;const login={server:'https://xnxkezilascdouyueukm.supabase.co',email:'fixture@example.invalid',password:'FAKE-SUPABASE'};
 const core={KEYS:{meteo:'meteo'},credentials(){return null},create(value){return {exportedAt:'2026-12-09T15:00:00Z',data:t2?{'casa-nl-shelly-cloud-v1':{server:'https://fixture.shelly.cloud'}}:value}},parse(x){return JSON.parse(x)}};
 const service=()=>({snapshot:()=>({}),backupSnapshot:()=>({}),presetSettings:()=>({}),value:()=>1});
 const win={CasaBackupCore:core,CasaBackupCrypto:Crypto,CasaPresence:{backupConfig:()=>cfg},CasaBackupSupabase:{credentials:async()=>login,clear(){},remember(value){assert(downloaded,'cache only after download');remembered=value}},CasaShelly:{hasUnsavedChanges:()=>false},CasaShellySetup:{isDirty:()=>false,snapshot:()=>({server:'https://fixture.shelly.cloud'})},CasaEnvironment:{getState:()=>({city:null,mode:'auto'})},CasaAddons:{veluxVisible:()=>true,bathroomFixturesVisible:()=>true},CasaEVRead:{layout:service()},CasaPlans:{},CasaDailyEnergyCore:{validate:v=>v}};
 for(const name of ['CasaPresenceRules','CasaPresenceHistory','CasaSensorHistory','CasaChristmasTree','CasaEnergyCost','CasaDailyEnergy','CasaApplianceTimerStore','CasaFanLayout','CasaDehumidifier','CasaHeater','CasaRoomNames','CasaWindows','CasaHome','CasaBannerSize','CasaAlarmLayout','CasaSensorLayout','CasaLabelLayout'])win[name]={...service(),flush(){},sync:async()=>{},resume(){}};
 const document={getElementById:el,querySelector:()=>({textContent:'fixture'}),body:{append(){}},createElement:()=>({click(){downloaded=true},remove(){}})};
 const storage={getItem:()=>null,setItem(){}};
 const context={window:win,document,localStorage:storage,CasaBackup:core,CasaBackupCrypto:Crypto,CasaEnvironment:win.CasaEnvironment,persist(){},persistRoomLayout(){},labels:true,showBlindBanners:true,URL:{createObjectURL(b){blob=b;return 'blob:fixture'},revokeObjectURL(){}},Blob,setTimeout(){},Date,Intl,JSON};
 vm.runInNewContext(fs.readFileSync(path.join(dir,'backup.js'),'utf8'),context);
 assert.match(fs.readFileSync(path.join(dir,'index.html'),'utf8'), /id="backup-include-cloud-key" type="checkbox" checked/);
 await el('export-data').click();
 if(mode==='receiver'){assert.equal(downloaded,false);assert.equal(remembered,null);assert.match(el('backup-status').textContent,/chave UniFi não está guardada/);assert.equal(el('backup-password').value,'');console.log(path.basename(dir),'missing UniFi key blocks incomplete protected backup');return}
 assert.equal(downloaded,true,el('backup-status').textContent);const data=JSON.parse(await blob.text());
 const unifi=t2?data.unifiCredentials:data.data.unifiCredentials;
 if(mode==='without-keys'){assert(!unifi&&!remembered);assert(!JSON.stringify(data).includes('FAKE-'));console.log(path.basename(dir),'explicit backup without keys preserved');return}
 assert.deepEqual(await Crypto.decryptUnifi(unifi,'fixture-password'),cfg);
 assert(remembered,'successful export caches encrypted Supabase access');assert.deepEqual(await Crypto.decryptSupabase(remembered,'fixture-password'),login);assert(!(await blob.text()).includes(login.password));assert.equal(!!unifi,mode!=='receiver');
 assert(!(await blob.text()).includes('FAKE-CLOUD'));assert(!(await blob.text()).includes('FAKE-UNIFI'));
 assert.equal(el('backup-password').value,'');console.log(path.basename(dir),mode,'exported with encrypted UniFi key and settings');
}
(async()=>{for(const m of ['receiver','emitter','without-keys'])await check(path.resolve(__dirname,'..'),m)})().catch(e=>{console.error(e);process.exit(1)});
