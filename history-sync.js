(function () {
  'use strict';

  const house = document.currentScript.dataset.house;
  const fromFile = window.location?.protocol === 'file:';
  const projectUrl = 'https://xnxkezilascdouyueukm.supabase.co';
  const publishableKey = 'sb_publishable_AUt0AI1NArlh2NJsuUrweQ_TkhOjaf1';
  const daily = window.CasaDailyEnergy;
  const plantSettings = window.CasaPlantSettingsSync?.mount(house, document, window);
  const presence = window.CasaPresence?.mount(house);
  const storageKey = 'casa-history-sync-' + house;
  const cadence = 120000; // Small writer/connection heartbeat remains fast.
  const historyCadence=900000;let lastHistoryDownload=0,historyRequested=false;
  let backupLogin=null,backupRecovery=null,manualAccess=null,useManualLogin=false,restoringBackup=false;
  const backupLoginKey=storageKey+'-backup-login';
  let client, session, busy = false;
  let downloaded = 0, sent = 0, downloadedHistory=null, fullHistoryAt=0;
  let syncAgain = false;
  let manualSyncQueued = false;
  let pendingRelease;
  let activitySchemaAvailable = true;
  let tariffSchemaAvailable = true;
  const setSharedRates = rates => window.CasaEnergyCost?.setSharedRates(rates);
  const setSharedActivity = row => window.CasaMeteoActivity?.setShared(row);
  let status = 'Inicia sessão para consultar o histórico partilhado.';

  const settings = document.getElementById('sync-settings-actions') || document.getElementById('energy-settings-actions');
  const access = document.createElement('button');
  access.type = 'button';
  access.className = 'secondary-action';
  access.textContent = 'Atualização';
  access.hidden = settings.id === 'sync-settings-actions';
  settings.append(access);

  const indicator = document.createElement('button');
  indicator.type = 'button';
  indicator.hidden = true;
  indicator.className = 'history-sync-indicator';
  indicator.innerHTML = `<span class="cloud-rail-track" aria-hidden="true"><i></i></span>
    <small class="cloud-rail-heading"></small>
    <svg class="history-sync-disconnected" viewBox="0 0 16 16" aria-hidden="true"
      fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
      <path d="M2 2l12 12M1 6a11 11 0 0 1 2-1.4M7 3.4A11 11 0 0 1 15 6M3.5 8.5a7 7 0 0 1 2.4-1.3M9.4 7.1a7 7 0 0 1 3.1 1.4M6 11a3 3 0 0 1 2.4-.6M8 13.3h.01"/>
    </svg>`;
  const shellyCounter = document.getElementById('shelly-activity');
  shellyCounter?.after(indicator);
  const roleLabel = indicator.querySelector('small');

  const dialog = document.createElement('dialog');
  dialog.className = 'energy-tariff-dialog popup history-sync-dialog';
  dialog.setAttribute('aria-labelledby', 'history-sync-title');
  dialog.innerHTML = `
    <button type="button" class="energy-tariff-close" aria-label="Fechar">×</button>
    <h2 id="history-sync-title">Atualização</h2>
    <form>
      ${fromFile ? '<p class="energy-hint">Neste ficheiro local, a sessão dura enquanto a página estiver aberta. Para guardar a sessão, abre a app por HTTPS ou localhost.</p>' : ''}
      <label>Email <input type="email" autocomplete="username" required></label>
      <label>Palavra-passe <input type="password" autocomplete="current-password" required></label>
      <button class="primary-action">Iniciar sessão</button>
    </form>
    <div data-signed-in hidden>
      <div class="history-sync-warning" hidden>
        <div role="alert">
          <strong>Já existe um emissor nesta casa</strong>
          <p>O Supabase recusou o envio deste dispositivo. Pode transferir a função com «Assumir como emissor neste dispositivo», sem tocar no outro dispositivo.</p>
        </div>
        <button type="button" data-dismiss-writer-warning class="secondary-action">Dispensar aviso</button>
      </div>
      <section class="history-sync-local">
        <h3>Este dispositivo</h3>
        <label class="energy-check"><input type="checkbox"> Recolher e enviar o histórico</label>
        <p class="energy-hint">Ativa apenas no dispositivo escolhido como emissor desta casa.</p>
        <div class="history-sync-actions">
          <button type="button" data-refresh class="secondary-action">Sincronizar agora</button>
          <button type="button" data-sign-out class="secondary-action">Terminar sessão</button>
        </div>
        <details class="history-sync-transfer">
          <summary>Transferir o emissor para este dispositivo</summary>
          <p class="energy-hint">O anterior passa a recetor quando voltar a comunicar. Os históricos e configurações são preservados.</p>
          <button type="button" data-force-writer class="secondary-action">Assumir como emissor neste dispositivo</button>
        </details>
      </section>
    </div>
    <p data-writer-status aria-live="polite" hidden></p>
    <p role="status"></p>
    <p data-continuity class="energy-hint" aria-live="polite" hidden></p>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const email = form.querySelector('[type=email]');
  const password = form.querySelector('[type=password]');
  const writerBox = dialog.querySelector('[type=checkbox]');
  const forceWriter = dialog.querySelector('[data-force-writer]');
  let writerCheck=null;
  const userControls = dialog.querySelector('[data-signed-in]');
  const feedback = dialog.querySelector('[role=status]');
  const writerStatus = dialog.querySelector('[data-writer-status]');
  const continuity = dialog.querySelector('[data-continuity]');
  const noWriter = 'Nenhum dispositivo está a enviar o histórico.';
  const writerWarning = dialog.querySelector('.history-sync-warning');
  const writerStorage = () => storageKey + '-writer-' + session.user.id;
  function writerSettings() {
    if (!session) return null;
    try { return JSON.parse(localStorage.getItem(writerStorage())); }
    catch { return null; }
  }


  const devices = window.CasaDeviceRegistry?.mount({house,host:userControls,
    getSession:()=>session,getClient:()=>client,
    getWriter(){let current=writerSettings();if(!current?.key){current={key:crypto.randomUUID(),enabled:false,conflict:false};localStorage.setItem(writerStorage(),JSON.stringify(current))}return current},
    readiness(){const cloud=window.CasaShelly?.emitterReadiness?.()||{ready:false,reason:'Configuração Shelly indisponível'};if(!cloud.ready)return cloud;const people=presence?.emitterReadiness?.()||{ready:true};return people.ready?{ready:!busy,reason:busy?'Sincronização em curso':''}:people},
    async accept(key){
      if(!session||busy)throw Error('A confirmação aguarda o fim da sincronização.');
      const owner=session.user.id;busy=true;
      try{
        if(!await window.CasaHistoryWriterCore.verify(client,house,key))throw Error('O emissor mudou entretanto. A transferência não foi aplicada neste dispositivo.');
        const remote=syncResult(await client.from('casa_energy_history').select('reading_at,snapshot').eq('house',house).single());
        if(session?.user.id!==owner)return;
        if(remote?.snapshot)daily.adoptWriterHistory(remote.snapshot);
        localStorage.setItem(writerStorage(),JSON.stringify({key,enabled:true,conflict:false}));
        pendingRelease=null;writerCheck=null;noWriterConfirmed=false;downloaded=0;sent=0;
        clearSyncConfirmation();setSharedActivity(null);setSharedRates(null);daily.setSharedHistory(null);presence?.emitterChanged();
        paint('Este dispositivo assumiu a função de emissor por pedido remoto.');
      }finally{busy=false;if(session?.user.id===owner)void sync()}
    }
  });

  const remoteUpdates=window.CasaRemoteAppUpdates?.mount({house,host:userControls,getSession:()=>session,getClient:()=>client,registry:devices});

  async function ensureWriter(){
    const writer=writerSettings(),owner=session?.user.id;
    if(!owner||!writer?.enabled||!client)return false;
    if(writerCheck?.owner===owner&&writerCheck.key===writer.key)return writerCheck.promise;
    const check={owner,key:writer.key};
    check.promise=(async()=>{
      try{
        const allowed=await window.CasaHistoryWriterCore.verify(client,house,writer.key);
        if(session?.user.id!==owner||writerSettings()?.key!==writer.key||!writerSettings()?.enabled)return false;
        if(!allowed){
          localStorage.setItem(writerStorage(),JSON.stringify({...writer,enabled:false,conflict:true}));
          clearSyncConfirmation();presence?.emitterChanged();
          paint('Este dispositivo passou a recetor: outro dispositivo assumiu a função de emissor.');
        }
        return allowed;
      }catch{return false}finally{if(writerCheck===check)writerCheck=null}
    })();
    writerCheck=check;return check.promise;
  }

  let noWriterConfirmed = false;
  let connectionLost = false;

  function paint(message = status) {
    status = message;
    forceWriter.disabled=busy||!session;
    form.hidden = Boolean(session) || Boolean(backupRecovery && !useManualLogin);
    if(backupRecovery){
      if(!session&&!useManualLogin&&backupRecovery.hidden)backupRecovery.open=true;
      backupRecovery.hidden=Boolean(session)||useManualLogin;
      backupRecovery.querySelector('label').hidden=Boolean(backupLogin);
      backupRecovery.querySelector('button').textContent=backupLogin?'Voltar a ligar':'Desbloquear e ligar';
    }
    if(manualAccess){manualAccess.hidden=Boolean(session);manualAccess.textContent=useManualLogin?'Usar a palavra-passe do backup':'Entrar com outra conta';}
    userControls.hidden = !session;
    continuity.hidden = !session;
    const writer = writerSettings();
    writerBox.checked = writer?.enabled === true;
    writerWarning.hidden = writer?.conflict !== true || noWriterConfirmed;
    const showNoWriter = Boolean(session) && !writerBox.checked && noWriterConfirmed;
    writerStatus.hidden = !showNoWriter;
    writerStatus.textContent = showNoWriter ? noWriter : '';
    feedback.textContent = status;
    indicator.hidden = !session;
    const disconnected = connectionLost || !navigator.onLine;
    indicator.dataset.emitterInactive = String(showNoWriter && !disconnected);
    document.body.classList.toggle('history-sync-active', Boolean(session));
    if (session) {
      const role = writerBox.checked ? 'Emissor' : 'Recetor';
      indicator.dataset.role = role;
      indicator.dataset.disconnected = String(disconnected);
      roleLabel.textContent = showNoWriter && !disconnected ? 'Sem\nemissor' : role;
      const action = 'Abrir atualização e dispositivos';
      indicator.setAttribute('aria-label', [role, disconnected ? 'Sem ligação' : '', showNoWriter ? noWriter : '', action].filter(Boolean).join(' · '));
      indicator.title = [action, showNoWriter ? noWriter : '', status].filter(Boolean).join(' · ');
    }
  }

  function connect() {
    if (client) return client;
    if (!window.supabase) {
      paint('Não foi possível carregar a ligação ao Supabase.');
      return null;
    }
    client = window.supabase.createClient(projectUrl, publishableKey, {
      auth: {storageKey, detectSessionInUrl:false, persistSession:!fromFile},
    });
    client.auth.onAuthStateChange((_event, nextSession) => {
      const changedUser = session?.user.id !== nextSession?.user.id;
      session = nextSession;
      if(backupLogin&&!restoringBackup&&backupLogin.email!==session?.user.email)backupLogin=null;
      if (changedUser) {
        if(backupRecovery)backupRecovery.querySelector('[role=status]').textContent='';
        setSharedActivity(null);
        setSharedRates(null);
      }
      if(changedUser)window.CasaShellyLive?.disconnect();
      // Keep app rendering out of the SDK's sign-in callback.
      setTimeout(() => {
        if (changedUser) {
          downloaded = 0;
          sent = 0;
          pendingRelease = null;
          continuity.textContent = '';
          clearSyncConfirmation();
          noWriterConfirmed = false;
          connectionLost = false;
          daily.setSharedHistory(null);
          status = session ? 'A ligar ao histórico…' : 'Sessão terminada.';
        }
        paint();
        plantSettings?.connect(client, session?.user.id ?? null);
        window.CasaShellyLive?.connect(client,session?.user.id??null,{getWriter:writerSettings,ensureWriter});
        presence?.connect(client, session?.user.id ?? null, () => writerSettings()?.enabled === true);
        devices?.connect();
        remoteUpdates?.connect();
        window.CasaSensorHistory?.connect(client, session?.user.id ?? null, () => writerSettings()?.enabled === true);
        if (session) sync();
      }, 0);
    });
    return client;
  }

  function clearSyncConfirmation() {
    delete indicator.dataset.syncOk;
  }

  function syncResult({data, error, status}) {
    connectionLost = Boolean(error) && (status === 0 || status === 502 || status === 503 || status === 504);
    if (error) throw error;
    return data;
  }

  async function showContinuity(owner) {
    const {data, error} = await client.from('casa_energy_history')
      .select('continuous_since,updated_at').eq('house', house).maybeSingle();
    if (session?.user.id !== owner || !dialog.open || !navigator.onLine) return;
    if (error) {
      continuity.textContent = 'Não foi possível consultar a sequência de gravações.';
    } else if (!data) {
      continuity.textContent = 'Ainda não há dados guardados no Supabase.';
    } else if (!data.continuous_since) {
      continuity.textContent = 'A sequência de gravações começa no próximo envio de dados novos.';
    } else {
      const format = value => new Date(value).toLocaleString('pt-PT', {timeZone:'Europe/Lisbon'});
      continuity.textContent = 'Última sequência de gravações: ' + format(data.continuous_since)
        + ' a ' + format(data.updated_at) + '.';
    }
  }

  async function sync(manual = false) {
    manual = manual === true;
    if (!session) return;
    if (!navigator.onLine) {
      clearSyncConfirmation();
      noWriterConfirmed = false;
      continuity.textContent = 'Sem ligação para consultar a sequência de gravações.';
      paint('Sem ligação à Internet. O histórico local continua disponível.');
      return;
    }
    if (busy) {
      syncAgain = true;
      manualSyncQueued ||= manual;
      return;
    }
    busy = true;
    forceWriter.disabled=true;
    indicator.setAttribute('aria-busy', 'true');
    const owner = session.user.id;
    const stillSignedIn = () => session?.user.id === owner;
    try {
      if (pendingRelease) {
        const release = pendingRelease;
        const response = await client.rpc('casa_release_energy_writer', {p_house:house, p_writer:release});
        if (!stillSignedIn()) return;
        syncResult(response);
        if (pendingRelease === release) pendingRelease = null;
      }
      const writer = writerSettings();
      if (writer?.enabled) {
        const snapshot = daily.snapshot();
        const readingAt = Math.max(0, ...Object.values(snapshot.entries).map(entry => entry.last[0]));
        if (!readingAt) {
          clearSyncConfirmation();
          paint('À espera dos primeiros dados de consumo neste dispositivo.');
          return;
        }
        const heartbeat = readingAt === sent;
        const args = {
          p_house:house, p_writer:writer.key, p_reading_at:heartbeat ? null : readingAt,
          p_snapshot:heartbeat ? null : snapshot,
        };
        let response;
        if (activitySchemaAvailable) {
          const activity = window.CasaMeteoActivity?.exportShared();
          if (activity) {
            const publishActivity = async (rpc, payload) => {
              const result = await client.rpc(rpc, payload);
              // Older databases reject more than 15 rows before saving anything.
              if (payload.p_activity.length > 15 && result.error?.code === '22023' &&
                  result.error.message === 'Too many activity rows' && stillSignedIn() && writerSettings()?.enabled) {
                return client.rpc(rpc, {...payload, p_activity:payload.p_activity.slice(0,15)});
              }
              return result;
            };
            const activityArgs = {...args, p_activity:activity};
            const rates = window.CasaEnergyCost?.snapshot().dailyRates;
            if (tariffSchemaAvailable && rates) {
              response = await publishActivity('casa_publish_energy_activity_tariff', {...activityArgs, p_tariff:rates});
              if (!stillSignedIn() || !writerSettings()?.enabled) return;
              if (['PGRST202','42883'].includes(response.error?.code)) {
                tariffSchemaAvailable = false;
                response = null;
              }
            }
            response ??= await publishActivity('casa_publish_energy_and_activity', activityArgs);
            if (!stillSignedIn() || !writerSettings()?.enabled) return;
            if (['PGRST202','42883'].includes(response.error?.code)) {
              activitySchemaAvailable = false;
              response = null;
            }
          }
        }
        response ??= await client.rpc('casa_publish_energy_history', args);
        if (!stillSignedIn()) return;
        const data = syncResult(response);
        if (!writerSettings()?.enabled||writerSettings()?.key!==writer.key) return;
        if (data === 'other_writer') {
          clearSyncConfirmation();
          localStorage.setItem(writerStorage(), JSON.stringify({...writer, enabled:false, conflict:true}));
          presence?.emitterChanged();
          paint('Modo de consulta ativo.');
          syncAgain = true;
          return;
        }
        if (writerSettings()?.conflict === true) dismissWriterWarning();
        sent = readingAt;
        if (data === 'saved' || data === 'unchanged') indicator.dataset.syncOk = 'true';
        paint('Histórico disponível para consulta nos outros dispositivos.');
        return;
      }

      const fields = 'reading_at,updated_at,writer_expires_at';
      const selectHistory = columns => client.from('casa_energy_history').select(columns).eq('house', house).maybeSingle();
      const activityFields = fields + ',meteo_activity,meteo_activity_at';
      let response = await selectHistory(activitySchemaAvailable ? activityFields + (tariffSchemaAvailable ? ',daily_tariff' : '') : fields);
      if (!stillSignedIn() || writerSettings()?.enabled) return;
      if (activitySchemaAvailable && tariffSchemaAvailable && ['42703','PGRST204'].includes(response.error?.code)) {
        tariffSchemaAvailable = false;
        response = await selectHistory(activityFields);
      }
      if (!stillSignedIn() || writerSettings()?.enabled) return;
      if (activitySchemaAvailable && ['42703','PGRST204'].includes(response.error?.code)) {
        activitySchemaAvailable = false;
        response = await selectHistory(fields);
      }
      if (!stillSignedIn()) return;
      const row = syncResult(response);
      if (writerSettings()?.enabled) return;
      setSharedActivity(row);
      setSharedRates(row?.daily_tariff ?? null);
      noWriterConfirmed = !row?.writer_expires_at || Date.parse(row.writer_expires_at) <= Date.now();
      if (!row) {
        clearSyncConfirmation();
        daily.setSharedHistory(null);
        downloaded = 0;
        paint('À espera do primeiro envio do dispositivo de recolha.');
        return;
      }
      const requestedHistory=historyRequested;historyRequested=false;
      if (row.reading_at !== downloaded && (!downloaded||manual||requestedHistory||Date.now()-lastHistoryDownload>=historyCadence)) {
        const baseline=downloaded&&downloadedHistory&&Date.now()-fullHistoryAt<86400000?downloaded:0;
        let record;
        try{
          record=syncResult(await client.rpc('casa_read_energy_delta',{p_house:house,p_after:manual?0:baseline}));
          if(!stillSignedIn()||writerSettings()?.enabled)return;
          if(!record)throw Error('History unavailable');
          record={...record,snapshot:window.CasaHistoryDelta.merge(baseline?downloadedHistory:null,record,window.CasaDailyEnergyCore.validate)};
        }catch{
          if(!stillSignedIn()||writerSettings()?.enabled)return;
          record=syncResult(await client.from('casa_energy_history').select('reading_at,snapshot').eq('house',house).single());
          if(!stillSignedIn()||writerSettings()?.enabled)return;
          record={...record,partial:false,snapshot:window.CasaDailyEnergyCore.validate(record.snapshot)};
        }
        if(!record.partial)fullHistoryAt=Date.now();
        downloadedHistory=record.snapshot;daily.setSharedHistory(record.snapshot);downloaded=record.reading_at;lastHistoryDownload=Date.now();
      }
      indicator.dataset.syncOk = 'true';
      paint('Histórico partilhado atualizado em ' + new Date(row.updated_at).toLocaleString('pt-PT', {timeZone:'Europe/Lisbon'}) + '.');
    } catch {
      if (stillSignedIn()) {
        clearSyncConfirmation();
        noWriterConfirmed = false;
        paint('Não foi possível sincronizar. O histórico local continua disponível.');
      }
    } finally {
      if (dialog.open && stillSignedIn()) {
        try {
          await showContinuity(owner);
        } catch {
          if (dialog.open && stillSignedIn() && navigator.onLine) {
            continuity.textContent = 'Não foi possível consultar a sequência de gravações.';
          }
        }
      }
      busy = false;
      forceWriter.disabled=!session;
      indicator.removeAttribute('aria-busy');
      if (syncAgain) {
        syncAgain = false;
        const queuedManual = manualSyncQueued;
        manualSyncQueued = false;
        setTimeout(() => sync(queuedManual), 0);
      }
    }
  }

  function openSyncDialog() {
    continuity.textContent = 'A consultar a sequência de gravações…';
    if(window.CasaSettingsShell)window.CasaSettingsShell.open(dialog);else dialog.showModal();
    if (connect()) sync();
    void devices?.refresh();
  }
  dialog.addEventListener('toggle',()=>{if(dialog.open)void devices?.refresh()});
  access.addEventListener('click', openSyncDialog);
  window.addEventListener('updatesettingsopen',()=>openSyncDialog());
  indicator.addEventListener('click', openSyncDialog);
  dialog.querySelector('.energy-tariff-close').addEventListener('click', () => dialog.close());
  function signInError(error) {
    if (!navigator.onLine) return 'Sem ligação à Internet. Tenta novamente quando estiveres online.';
    if (error?.code === 'email_not_confirmed') return 'O email deste utilizador ainda não foi confirmado no Supabase.';
    if (error?.code === 'invalid_credentials') return 'Email ou palavra-passe incorretos. Usa a conta criada em Authentication → Users.';
    if (error?.status === 429) return 'Demasiadas tentativas. Aguarda um pouco e volta a tentar.';
    if (fromFile) return 'O navegador não conseguiu iniciar sessão a partir deste ficheiro. Abre a app por HTTPS ou localhost e tenta de novo.';
    if (error?.name === 'AuthRetryableFetchError' || error?.name === 'TypeError') {
      return 'Não foi possível contactar o Supabase. Verifica a ligação e tenta de novo.';
    }
    return 'Não foi possível concluir o início de sessão. Reabre a app e tenta de novo.';
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      if (!connect()) return;
      const submitted={server:projectUrl,email:email.value.trim(),password:password.value};
      const {error} = await client.auth.signInWithPassword({email:submitted.email, password:submitted.password});
      if(!error)backupLogin=submitted;
      if (error) paint(signInError(error));
    } catch (error) {
      paint(signInError(error));
    } finally {
      password.value = '';
      button.disabled = false;
    }
  });

  forceWriter.addEventListener('click',async()=>{
    if(!session||busy)return;
    const owner=session.user.id,key=crypto.randomUUID();
    busy=true;forceWriter.disabled=true;paint('A transferir a função de emissor…');
    try{
      const result=await window.CasaHistoryWriterCore.takeover(client,house,key);
      if(session?.user.id!==owner)return;
      const remote=result==='claimed'?syncResult(await client.from('casa_energy_history').select('reading_at,snapshot').eq('house',house).single()):null;
      if(session?.user.id!==owner)return;
      if(remote?.snapshot)daily.adoptWriterHistory(remote.snapshot);
      localStorage.setItem(writerStorage(),JSON.stringify({key,enabled:true,conflict:false}));
      pendingRelease=null;writerCheck=null;noWriterConfirmed=false;
      clearSyncConfirmation();setSharedActivity(null);setSharedRates(null);daily.setSharedHistory(null);
      downloaded=0;sent=0;presence?.emitterChanged();
      paint(result==='claimed'?'Este dispositivo assumiu a função de emissor.':'Emissor ativado. A aguardar os primeiros dados de consumo.');
    }catch(error){if(session?.user.id===owner)paint(error.message)}
    finally{busy=false;forceWriter.disabled=!session;if(session?.user.id===owner)void sync()}
  });

  writerBox.addEventListener('change', () => {
    if (!session) return;
    try {
      const current = writerSettings();
      const key = current?.key ?? crypto.randomUUID();
      localStorage.setItem(writerStorage(), JSON.stringify({...current, key, enabled:writerBox.checked, conflict:false}));
      noWriterConfirmed = false;
      if (!writerBox.checked && current?.enabled) pendingRelease = key;
      clearSyncConfirmation();
      paint();
      if (writerBox.checked) {
        setSharedActivity(null);
        setSharedRates(null);
        daily.setSharedHistory(null);
        downloaded = 0;
        sent = 0;
      }
      sync();
    } catch {
      paint('Não foi possível guardar a opção neste navegador.');
    }
  });
  writerBox.addEventListener('change', () => presence?.emitterChanged());
  function dismissWriterWarning() {
    const current = writerSettings();
    if (!current?.conflict) return;
    try {
      localStorage.setItem(writerStorage(), JSON.stringify({...current, conflict:false}));
      paint();
    } catch {
      paint('Não foi possível dispensar o aviso neste navegador.');
    }
  }

  dialog.querySelector('[data-dismiss-writer-warning]').addEventListener('click', dismissWriterWarning);
  dialog.querySelector('[data-refresh]').addEventListener('click', () => {
    void devices?.refresh();
    void presence?.sync();
    void window.CasaSensorHistory?.sync(true);
    sync(true);
    void plantSettings?.sync();
  });
  dialog.querySelector('[data-sign-out]').addEventListener('click', async () => {
    const {error} = await client.auth.signOut({scope:'local'});
    if (error) paint('Não foi possível terminar a sessão.');
  });
  window.addEventListener('energytariffsave', () => { if (writerSettings()?.enabled) sync(); });
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  window.addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  window.setInterval(() => { if (!document.hidden) sync(); }, cadence);
  async function restoreImportedAccess(value){
    if(restoringBackup)return false;
    const plain=window.CasaBackupCrypto.supabaseConfig(value);restoringBackup=true;backupLogin=plain;
    email.value=plain.email;password.value='';
    try{
      if(!connect())throw Error('Não foi possível carregar a ligação ao Supabase.');
      paint('A ligar ao Supabase com o acesso importado…');
      const {error}=await client.auth.signInWithPassword({email:plain.email,password:plain.password});
      backupLogin=plain;
      if(error){paint('Acesso recuperado do backup. '+signInError(error));return false;}
      password.value='';return true;
    }catch{paint('Acesso desbloqueado. Volta a tentar ligar quando houver Internet, sem introduzir novamente a palavra-passe.');return false;}finally{restoringBackup=false}
  }
  window.CasaHistorySyncAccess={
    ensureWriter,
    restoreImported:restoreImportedAccess,
    credentials:()=>backupLogin?{...backupLogin}:null,
    email:()=>session?.user.email||email.value.trim(),
    refresh:()=>session?sync():Promise.resolve(),
    refreshHistory:()=>{historyRequested=true;return session?sync():Promise.resolve()},
    storageKey:backupLoginKey
  };
  let savedLogin=null;try{const value=JSON.parse(localStorage.getItem(backupLoginKey)||'null');if(value)savedLogin=window.CasaBackupCrypto.validateSupabase(value)}catch{}
  if(savedLogin){
    const recovery=document.createElement('details');recovery.className='backup-supabase-recovery';
    recovery.open=true;
    recovery.innerHTML='<summary>Entrar com o acesso do backup</summary><p>Usa a mesma palavra-passe que protege o JSON. O email e a palavra-passe Supabase são recuperados automaticamente.</p><label>Palavra-passe do backup<input type="password" autocomplete="off"></label><button type="button">Desbloquear e ligar</button><p role="status"></p>';
    if(fromFile){const hint=document.createElement('p');hint.className='energy-hint';hint.textContent='Neste ficheiro local, a sessão dura enquanto a página estiver aberta. Abre a app por HTTPS para manter a sessão.';recovery.append(hint)}
    form.before(recovery);backupRecovery=recovery;
    manualAccess=document.createElement('button');manualAccess.type='button';manualAccess.className='secondary-action backup-manual-login';recovery.after(manualAccess);
    manualAccess.addEventListener('click',()=>{useManualLogin=!useManualLogin;paint();if(useManualLogin)email.focus();else recovery.querySelector('input').focus()});
    const input=recovery.querySelector('input'),button=recovery.querySelector('button'),message=recovery.querySelector('[role=status]');
    const unlock=async()=>{if(button.disabled)return;button.disabled=true;try{const plain=backupLogin||await window.CasaBackupCrypto.decryptSupabase(savedLogin,input.value);const connected=await restoreImportedAccess(plain);message.textContent=connected?'Sessão iniciada com o acesso do backup.':'Acesso desbloqueado. Podes voltar a tentar ligar sem repetir a palavra-passe.';recovery.open=!connected}catch(e){message.textContent=e.message}finally{input.value='';button.disabled=false;paint()}};
    button.addEventListener('click',unlock);
    input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();void unlock()}});
    paint();
  }
  void window.CasaBackupLoginResume?.consume(house).then(value=>{if(value)return restoreImportedAccess(value)}).catch(()=>paint('Não foi possível retomar o acesso importado. Usa Entrar com o acesso do backup.'));
  try { if (!fromFile && localStorage.getItem(storageKey)) connect(); }
  catch { paint('O armazenamento da sessão está indisponível neste navegador.'); }
})();
