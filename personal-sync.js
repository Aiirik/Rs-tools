// Private, single-account sync. Only explicitly listed application data is sent.
(() => {
  if(window.top!==window)return;
  const keys=["rs3-player-lookup-v1","bond-storage","rs3-settings-storage","xp-calculator-form","money-maker-form","price-tracker-storage","rs-tools-sessions","rs-tools-watch-meta","rs-tools-timer","runeNameForge.watched.v1","runeNameForge.confirmedReleases.v1","runeNameForge.filters.v1","runeNameForge.ui.v1","runeNameForge.watchedChecks.v1","runeNameForge.exactSearch.v1","runeNameForge.nameStatus.v1","runeNameForge.pinTopControls.v1","runeNameForge.forgeChecks.v2","runeNameForge.forgeShortlist.v1","runeNameForge.forgeHistory.v1","runeNameForge.forgePreferences.v1","runeNameForge.watchPreferences.v1","rs-tools-view-preferences-v1"], origin='https://rs-tools.aiirik.workers.dev', connection='runeNameForge.workerConnection.v1', baselineKey='rs-tools-sync-baseline-v1', backupKey='rs-tools-sync-local-backup-v1';
  let running=false, loaded=false, message='', lastToken='', pendingReload=false;
  const readJSON=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}};
  const token=()=>window.RS3Account?.token()||'';
  const current=k=>localStorage.getItem(k);
  const snapshot=()=>Object.fromEntries(keys.map(k=>[k,current(k)]));
  const publish=m=>{message=m;window.dispatchEvent(new CustomEvent('rs-tools-sync-status',{detail:m}));};
  async function api(t,changes){
    const r=await fetch(origin+'/api/personal-sync',{method:changes?'POST':'GET',headers:{Authorization:'Bearer '+t,...(changes?{'Content-Type':'application/json'}:{})},...(changes?{body:JSON.stringify({changes})}:{}),credentials:'omit',cache:'no-store',redirect:'follow',signal:AbortSignal.timeout(8000)});
    const d=await r.json().catch(()=>({}));if(!r.ok||!d.entries)throw Error(d.error||'Cloud sync unavailable (HTTP '+r.status+')');return d;
  }
  async function sync(allowApply=true){
    const t=token();if(!t){publish('Sign in with Google to enable device sync.');return false}
    if(running)return false;running=true;
    try{
      if(t!==lastToken){lastToken=t}
      const base=readJSON(baselineKey+'-'+window.RS3Account.session().sub,{}),before=snapshot(),remote=(await api(t)).entries,changes={},apply={},conflicts=[];
      for(const k of keys){
        const local=before[k],cloud=remote[k],known=base[k];
        if(!known){
          if(!cloud){if(local!==null)changes[k]={rev:0,value:local};continue}
          if(local===null||local===cloud.value){apply[k]=cloud;continue}
          // Never overwrite an existing local list silently on a new device.
          conflicts.push(k);continue;
        }
        const dirty=local!==known.value, newer=(cloud?.rev||0)!==known.rev;
        if(dirty&&newer&&local!==cloud?.value){conflicts.push(k);continue}
        if(dirty&&!newer){changes[k]={rev:known.rev,value:local};continue}
        if(cloud)apply[k]=cloud;
      }
      if(conflicts.length&&allowApply){
        const useCloud=window.confirm('RS3 Tools found different saved data on this device and in the cloud. Press OK to use cloud data for the '+conflicts.length+' conflicting setting(s), or Cancel to keep this device\'s data and upload it. A local backup is saved first.');
        const backup=readJSON(backupKey,{});for(const k of conflicts)backup[k]=before[k];localStorage.setItem(backupKey,JSON.stringify(backup));
        for(const k of conflicts){if(useCloud&&remote[k])apply[k]=remote[k];else changes[k]={rev:remote[k]?.rev||0,value:before[k]}}
      }
      if(token()!==t)return false;
      // A user may have edited while the request or confirmation was pending.
      for(const k of Object.keys(changes))if(current(k)!==before[k])delete changes[k];
      const sent=Object.keys(changes).length?await api(t,changes):{entries:{},conflicts:[]};
      if(token()!==t)return false;
      let changed=false;
      for(const [k,v] of Object.entries(apply)){
        if(current(k)!==before[k]||(!allowApply&&current(k)!==v.value))continue;
        if(current(k)!==v.value){if(v.value===null)localStorage.removeItem(k);else localStorage.setItem(k,v.value);changed=true}
        base[k]=v;
      }
      for(const [k,v] of Object.entries(sent.entries))if(v&&!sent.conflicts?.includes(k))base[k]=v;
      localStorage.setItem(baselineKey+'-'+window.RS3Account.session().sub,JSON.stringify(base));
      publish(conflicts.length&&!allowApply?'Cloud changes available; reopen the page to synchronize.':sent.conflicts?.length?'Cloud sync conflict; retrying on next sync.':'Cloud synced · '+new Date().toLocaleTimeString());
      if(changed&&loaded)pendingReload=true;
      return changed;
    }catch(e){publish('Sync: '+(e.message||'Unavailable'));return false}
    finally{running=false}
  }
  window.RS3Sync={sync,status:()=>message,markLoaded:()=>{loaded=true},refresh:()=>refresh()};
  // Existing app state is rehydrated only after a reload; do not reload during editing.
  const refresh=async()=>{await sync();if(pendingReload&&document.visibilityState==='visible'){pendingReload=false;location.reload()}};
  window.addEventListener('focus',()=>{if(loaded)void refresh()});
  document.addEventListener('visibilitychange',()=>{if(loaded&&document.visibilityState==='visible')void refresh()});
  window.addEventListener('storage',e=>{if(e.key===connection&&loaded)void refresh()});
  // Save promptly after edits, but coalesce rapid inputs and avoid reloads while typing.
  let editTimer=0;
  const queueSync=()=>{if(!loaded||!token())return;clearTimeout(editTimer);editTimer=setTimeout(()=>{if(running){queueSync();return}const session=window.RS3Account?.session();if(!session)return;const base=readJSON(baselineKey+'-'+session.sub,{});if(keys.some(k=>current(k)!==(base[k]?.value??null)))void sync(false)},900)};
  window.RS3Sync.queue=queueSync;
  window.addEventListener('storage',e=>{if(keys.includes(e.key))queueSync()});
  document.addEventListener('input',queueSync,true);
  document.addEventListener('change',queueSync,true);
  document.addEventListener('click',queueSync,true);
  setInterval(()=>{if(loaded&&document.visibilityState==='visible')void sync(false)},20000);
})();
