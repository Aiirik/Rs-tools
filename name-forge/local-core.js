/* Pure helpers shared by the device cache and its tests. */
(() => {
  const recordKey=r=>[r.id||'',r.oldName||'',r.newName||'',r.resolvedAt||r.createdAt||''].join('|');
  const validRecord=(r,status)=>r&&typeof r.oldName==='string'&&r.oldName.length>0&&r.oldName.length<=100&&typeof r.newName==='string'&&r.newName.length<=100&&(status==='pending'||Number.isFinite(Date.parse(r.resolvedAt)));
  const sortRecords=rows=>rows.sort((a,b)=>(Date.parse(b.resolvedAt||b.createdAt)||0)-(Date.parse(a.resolvedAt||a.createdAt)||0));
  function planPage(rows,known,cutoff=null){
    let overlap=false,reachedCutoff=false;const records=[];
    for(const r of rows){
      if(!validRecord(r,'approved'))continue;
      if(cutoff!==null&&Date.parse(r.resolvedAt)<cutoff){reachedCutoff=true;continue}
      const record={...r,status:'approved'},key=recordKey(record);
      if(known.has(key)){overlap=true;continue}known.add(key);records.push(record);
    }
    return {records,overlap,reachedCutoff};
  }
  const KEYS=['watched.v1','confirmedReleases.v1','filters.v1','ui.v1','watchedChecks.v1','exactSearch.v1','nameStatus.v1','pinTopControls.v1','forgeChecks.v2','forgeShortlist.v1','forgeHistory.v1','forgePreferences.v1','watchPreferences.v1'].map(x=>'runeNameForge.'+x);
  function validateBackup(value){
    if(!value||value.format!=='rs3-name-forge-device'||value.version!==1||!Array.isArray(value.approved)||!Array.isArray(value.pending)||!value.preferences||typeof value.preferences!=='object')throw Error('Invalid Name Forge backup.');
    if(value.approved.length>2000000||value.pending.length>500000||!value.approved.every(r=>validRecord(r,'approved'))||!value.pending.every(r=>validRecord(r,'pending')))throw Error('Invalid history records.');
    const preferences={};for(const key of KEYS){if(!Object.hasOwn(value.preferences,key))continue;const v=value.preferences[key];if(typeof v!=='string'||v.length>4000000)throw Error('Invalid saved settings.');const parsed=JSON.parse(v);const arrays=/\.(watched|confirmedReleases|forgeChecks|forgeShortlist|forgeHistory)\./.test(key);if(arrays&&!Array.isArray(parsed))throw Error('Invalid saved list.');if(!arrays&&parsed===null)throw Error('Invalid saved setting.');preferences[key]=v}
    return {approved:value.approved.map(r=>({...r,status:'approved'})),pending:value.pending.map(r=>({...r,status:'pending'})),preferences,lastSync:typeof value.lastSync==='string'&&Number.isFinite(Date.parse(value.lastSync))?value.lastSync:null,pendingLastSync:typeof value.pendingLastSync==='string'&&Number.isFinite(Date.parse(value.pendingLastSync))?value.pendingLastSync:null,pendingComplete:value.pendingComplete===true};
  }
  globalThis.ForgeLocalCore={recordKey,validRecord,sortRecords,planPage,KEYS,validateBackup};
})();
