/* All original cache endpoints now run inside this browser. Only fixed live
   lookups travel to the authenticated Cloudflare Worker. */
(() => {
 const C=globalThis.ForgeLocalCore, key='runeNameForge.workerConnection.v1', original=window.fetch.bind(window);
 const DB='rs3-name-forge-device', STORE=['approved','pending','meta','dictionary'];
 let opening, active=null, stopRequested=false, controller=null, state={running:false,pages:0,added:0,total:0,pendingTotal:0,error:null,phase:null,offset:0,stopped:false};
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const WORKER_ORIGIN='https://rs-tools.aiirik.workers.dev';
 const account=()=>window.parent.RS3Account||window.RS3Account;
 const read=()=>({url:WORKER_ORIGIN,token:account()?.token()||''});
 function endpoint(value){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('Enter the HTTPS Worker origin only.');return u.origin}
 const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
 const fail=(message,status=503)=>json({error:message},status);
 const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('Device storage request failed.'))});
 function open(){if(!opening)opening=new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{for(const s of STORE)if(!r.result.objectStoreNames.contains(s))r.result.createObjectStore(s)};r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();opening=null};resolve(db)};r.onerror=()=>reject(r.error||Error('Device storage unavailable.'));r.onblocked=()=>reject(Error('Close other Name Forge tabs.'))}).catch(e=>{opening=null;throw e});return opening}
 async function tx(names,mode,fn){const db=await open(),t=db.transaction(names,mode);const complete=new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=()=>reject(t.error||Error('Device storage transaction aborted.'));t.onerror=()=>reject(t.error||Error('Device storage transaction failed.'))});complete.catch(()=>{});try{const result=await fn(Object.fromEntries(names.map(n=>[n,t.objectStore(n)])));await complete;return result}catch(e){try{t.abort()}catch{}throw e}}
 const defaultMeta=()=>({revision:0,pendingRevision:0,lastSync:null,pendingLastSync:null,pendingComplete:false,complete:false,historyOffset:0,checkpoint:null});
 const meta=()=>tx(['meta'],'readonly',async s=>({...defaultMeta(),...await request(s.meta.get('state'))}));
 const count=store=>tx([store],'readonly',s=>request(s[store].count()));
 const rows=store=>tx([store],'readonly',s=>request(s[store].getAll()));
 const getDictionary=()=>tx(['dictionary'],'readonly',s=>request(s.dictionary.get('full')));
 async function saveApproved(records,patch){return tx(['approved','meta'],'readwrite',async s=>{const m={...defaultMeta(),...await request(s.meta.get('state'))};for(const r of records)s.approved.put(r,C.recordKey(r));const next={...m,...patch,revision:m.revision+1};s.meta.put(next,'state');return next})}
 async function savePending(records){return tx(['pending','meta'],'readwrite',async s=>{const m={...defaultMeta(),...await request(s.meta.get('state'))};s.pending.clear();for(const r of records)s.pending.put(r,C.recordKey(r));s.meta.put({...m,pendingRevision:m.pendingRevision+1,pendingLastSync:new Date().toISOString(),pendingComplete:true},'state')})}
 const owner=globalThis.crypto?.randomUUID?.() || Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4)), n=>n.toString(16)).join('-');
 async function lock(fn){
   if(navigator.locks?.request)return navigator.locks.request(DB+'-write',{mode:'exclusive',ifAvailable:true},async l=>{if(!l)throw Error('Another Name Forge tab is updating the cache.');return fn(async()=>{})});
   const renew=()=>tx(['meta'],'readwrite',async s=>{const lease=await request(s.meta.get('lease'));if(lease&&lease.owner!==owner&&lease.expires>Date.now())throw Error('Another Name Forge tab is updating the cache.');s.meta.put({owner,expires:Date.now()+120000},'lease')});
   await renew();try{return await fn(renew)}finally{await tx(['meta'],'readwrite',async s=>{if((await request(s.meta.get('lease')))?.owner===owner)s.meta.delete('lease')}).catch(()=>{})}
 }
 async function remote(path,init={}){
   const cfg=read();if(!cfg.url||!cfg.token)return fail('Sign in with Google in Settings to enable live name tools.');
   let url;try{url=endpoint(cfg.url)}catch{return fail('Invalid Worker address.')}
   const headers=new Headers(init.headers||{});headers.set('Authorization','Bearer '+cfg.token);
   const timeout=path.startsWith('/api/dictionary')?60000:path.startsWith('/api/wom/page')?35000:15000;
   const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),timeout);
   const cancel=()=>abort.abort();if(init.signal?.aborted)cancel();else init.signal?.addEventListener('abort',cancel,{once:true});
   try{return await original(url+path,{...init,method:'GET',headers,signal:abort.signal,credentials:'omit',redirect:'follow',cache:'no-store'})}
   catch(e){if(init.signal?.aborted)throw e;return fail('Worker unavailable or request timed out. Check connection settings.')}
   finally{clearTimeout(timer);init.signal?.removeEventListener('abort',cancel)}
 }
 // Direct public WOM reads use the browser's normal network path, not account credentials.
 let directUnavailable=false;
 async function womPage(offset,status){
   const query=new URLSearchParams({status,offset:String(offset),limit:'50'});
   if(!directUnavailable){
     try{
       const r=await original('https://api.wiseoldman.net/v2/names?'+query,{mode:'cors',credentials:'omit',redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(25000)])});
       if(r.status===429){
         const raw=r.headers.get('Retry-After'),n=Number(raw),d=Date.parse(raw);
         const wait=raw&&Number.isFinite(n)?n*1000:Number.isFinite(d)?d-Date.now():60000;
         return json({source:'upstream',retryAfterMs:Math.max(1000,wait)},429);
       }
       if(r.ok)return r;
       return json({error:'Direct Wise Old Man request failed (HTTP '+r.status+').'},r.status);
     }catch(e){if(controller.signal.aborted)throw e;directUnavailable=true}
   }
   return remote('/api/wom/page?'+query,{signal:controller.signal});
 }
 let lastWom=0;
 async function pause(ms){const end=Date.now()+ms;while(!stopRequested&&Date.now()<end)await sleep(Math.min(500,end-Date.now()));if(stopRequested)throw Error('Stopped')}
 async function page(offset,status,renew){
   for(let attempt=0;attempt<4;attempt++){
     await renew();await pause(Math.max(0,lastWom+3500-Date.now()));if(stopRequested)throw Error('Stopped');
     lastWom=Date.now();const r=await womPage(offset,status);
     const data=await r.json().catch(()=>null);
     if(r.ok&&Array.isArray(data)&&data.length<=50)return data;
     if(r.status===429){const wait=Math.max(1000,Number(data?.retryAfterMs)||60000);if(wait>60000||attempt===3)throw Error((data?.source==='local'?'Request cooldown':'Wise Old Man rate limit')+'. Retry after '+new Date(Date.now()+wait).toLocaleString()+'; saved pages are retained.');state.retrying=true;await pause(wait+150);continue}
     if(r.status===401||r.status===403||r.status===503||attempt===3)throw Error(data?.error||'Name history request failed.');
     state.retrying=true;await pause(2000*(attempt+1));
   }
   throw Error('Name history request failed.');
 }
 async function sync(mode,months,renew){
   let m=await meta();const cached=await rows('approved'),known=new Set(cached.map(C.recordKey));
   state.total=known.size;state.pendingTotal=await count('pending');
   const resumed=mode==='range'&&m.checkpoint?.months===months&&m.checkpoint.offset>0;
   if(stopRequested)return;
   state.phase=mode;
   const date=new Date();date.setMonth(date.getMonth()-months);
   const cutoff=mode==='range'?(resumed?m.checkpoint.cutoff:date.getTime()):null;
   let offset=mode==='range'&&resumed?Math.max(0,m.checkpoint.offset-100):mode==='history'?Math.max(0,m.historyOffset-100):0;
   if(mode==='history'&&m.complete)return;
   for(let i=0;!stopRequested;i++){
     if(mode==='latest'&&i>=1000)throw Error('Latest update reached its scan limit. Use a range update to continue.');
     const batch=await page(offset,'approved',renew),plan=C.planPage(batch,known,cutoff);
     const done=batch.length<50||(mode==='range'&&plan.reachedCutoff)||(mode==='latest'&&plan.overlap);
     const patch={lastSync:new Date().toISOString()};
     if(mode==='range')patch.checkpoint=done?null:{months,offset:offset+50,cutoff};
     if(mode==='history'){patch.historyOffset=offset+batch.length;patch.complete=batch.length<50}
     await saveApproved(plan.records,patch);
     state.pages++;state.added+=plan.records.length;state.total=known.size;state.offset=offset;state.retrying=false;
     if(done)break;offset+=50;
   }
   if(!stopRequested&&mode!=='latest'){
     state.phase='pending';const pending=new Map();let offset=0;
     while(!stopRequested){const batch=await page(offset,'pending',renew);for(const raw of batch)if(C.validRecord(raw,'pending')){const r={...raw,status:'pending'};pending.set(C.recordKey(r),r)}state.pages++;state.offset=offset;state.retrying=false;if(batch.length<50){await savePending([...pending.values()]);state.pendingTotal=pending.size;break}offset+=50}
   }
 }
 function start(mode,months){
   if(active)return fail('An update is already running.',409);
   const cfg=read();if(!cfg.url||!cfg.token)return fail('Sign in with Google in Settings to enable live name tools.');
   stopRequested=false;directUnavailable=false;controller=new AbortController();
   state={running:true,pages:0,added:0,total:0,pendingTotal:0,error:null,phase:mode,offset:0,stopped:false,retrying:false};
   active=lock(renew=>sync(mode,months,renew)).catch(e=>{if(!stopRequested)state.error=e.message||'Cache update failed.'}).finally(()=>{state.stopped=stopRequested;state.running=false;active=null;controller=null;stopRequested=false});
   return json({ok:true,started:true,mode},202);
 }
 async function cached(store,u){
   const rev=store==='approved'?'revision':'pendingRevision';
   return tx([store,'meta'],'readonly',async s=>{const m={...defaultMeta(),...await request(s.meta.get('state'))},total=await request(s[store].count());const unchanged=u.searchParams.get('revision')===String(m[rev]);const records=unchanged?undefined:C.sortRecords(await request(s[store].getAll()));return json({records,unchanged,revision:m[rev],total,lastSync:store==='approved'?m.lastSync:m.pendingLastSync,complete:store==='approved'?m.complete:m.pendingComplete,historyOffset:m.historyOffset})});
 }
 async function dictionary(init){let text=await getDictionary();if(!text){const r=await remote('/api/dictionary',init);if(!r.ok)return r;text=await r.text();if(text.length<1000000||text.length>10000000)return fail('Dictionary download incomplete.',502);await tx(['dictionary'],'readwrite',s=>{s.dictionary.put(text,'full')})}return new Response(text,{headers:{'Content-Type':'text/plain; charset=utf-8'}})}
 window.fetch=async(input,init={})=>{
   if(typeof input!=='string'||!input.startsWith('/api/'))return original(input,init);
   const u=new URL(input,location.origin);
   try{
     switch(u.pathname){
       case '/api/cache':return await cached('approved',u);
       case '/api/pending-cache':return await cached('pending',u);
       case '/api/sync-status':{const m=await meta();return json({...state,total:await count('approved'),pendingTotal:await count('pending'),lastSync:m.lastSync,pendingLastSync:m.pendingLastSync,pendingComplete:m.pendingComplete})}
       case '/api/sync':{const mode=['latest','history'].includes(u.searchParams.get('mode'))?u.searchParams.get('mode'):'range';return start(mode,Math.max(1,Math.min(120,Number(u.searchParams.get('months'))||6)))}
       case '/api/stop':stopRequested=true;controller?.abort();return json({ok:true,stopping:!!active});
       case '/api/dictionary':return await dictionary(init);
       default:return await remote(input,init);
     }
   }catch(e){if(init.signal?.aborted)throw e;return fail(e.message||'Device storage unavailable.',500)}
 };
 async function stats(){
   const m=await meta(),[approved,pending,dict]=await Promise.all([count('approved'),count('pending'),getDictionary()]);
   let usage='';try{const estimate=await navigator.storage?.estimate();if(Number.isFinite(estimate?.usage))usage=' · '+(estimate.usage/1048576).toFixed(1)+' MB site storage'}catch{}
   document.getElementById('forgeStorageStatus').textContent=approved.toLocaleString()+' approved · '+pending.toLocaleString()+' pending'+(dict?' · dictionary cached':'')+usage+(m.lastSync?' · updated '+new Date(m.lastSync).toLocaleString():'')+(m.checkpoint?' · range update can resume':'');
 }
 async function exportBackup(){
   const data=await tx(['approved','pending','meta'],'readonly',async s=>({approved:await request(s.approved.getAll()),pending:await request(s.pending.getAll()),m:await request(s.meta.get('state'))||defaultMeta()}));
   const preferences={};for(const k of C.KEYS){const v=localStorage.getItem(k);if(v!==null)preferences[k]=v}
   const file={format:'rs3-name-forge-device',version:1,createdAt:new Date().toISOString(),approved:data.approved,pending:data.pending,lastSync:data.m.lastSync,pendingLastSync:data.m.pendingLastSync,pendingComplete:data.m.pendingComplete,preferences};
   const url=URL.createObjectURL(new Blob([JSON.stringify(file)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='rs3-name-forge-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 async function importBackup(file){
   if(!file||file.size>250000000)throw Error('Select a valid backup under 250 MB.');
   const b=C.validateBackup(JSON.parse(await file.text()));
   if(!confirm('Replace local Name Forge history and saved lists with this backup?'))return;
   await lock(()=>tx(['approved','pending','meta'],'readwrite',async s=>{const m={...defaultMeta(),...await request(s.meta.get('state'))};s.approved.clear();s.pending.clear();for(const r of b.approved)s.approved.put(r,C.recordKey(r));for(const r of b.pending)s.pending.put(r,C.recordKey(r));s.meta.put({...defaultMeta(),revision:m.revision+1,pendingRevision:m.pendingRevision+1,lastSync:b.lastSync,pendingLastSync:b.pendingLastSync,pendingComplete:b.pendingComplete},'state')}));
   for(const k of C.KEYS){if(Object.hasOwn(b.preferences,k))localStorage.setItem(k,b.preferences[k]);else localStorage.removeItem(k)}location.reload();
 }
 window.addEventListener('DOMContentLoaded',()=>{
   const $=id=>document.getElementById(id),status=$('forgeApiStatus'),badge=$('forgeApiBadge');
   async function test(){const cfg=read();badge.dataset.connected='false';if(!cfg.token){status.textContent='Sign in with Google from the main Settings page to use live name tools.';badge.textContent='Live offline';return false}
   try{const r=await remote('/api/health');const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Live service unavailable');status.textContent='Google account connected. Live data is ready.';badge.textContent='Live connected';badge.dataset.connected='true';return true}catch(e){status.textContent=e.message;badge.textContent='Live offline';return false}}
   if(window.parent!==window)document.querySelectorAll('.name-tool-options').forEach(options=>{options.hidden=false;options.onclick=()=>{openSettings();void stats().catch(e=>{$('forgeStorageStatus').textContent=e.message})}});
   badge.onclick=()=>{openSettings();void stats().catch(e=>{$('forgeStorageStatus').textContent=e.message})};
   $('settingsButton').addEventListener('click',()=>void stats().catch(e=>{$('forgeStorageStatus').textContent=e.message}));
   const run=fn=>async()=>{try{await fn();await stats()}catch(e){$('forgeStorageStatus').textContent=e.message||'Storage operation failed.'}};
   $('forgeStorageExport').onclick=run(exportBackup);
   $('forgeStorageImport').onclick=()=>$('forgeStorageFile').click();
   $('forgeStorageFile').onchange=async e=>{const file=e.target.files[0];if(file)await run(()=>importBackup(file))();e.target.value=''};
   $('forgeStorageClear').onclick=run(async()=>{if(!confirm('Clear downloaded name history and the downloaded dictionary? Watched names, ratings and shortlists will be kept.'))return;await lock(()=>tx(['approved','pending','meta','dictionary'],'readwrite',async s=>{const m={...defaultMeta(),...await request(s.meta.get('state'))};s.approved.clear();s.pending.clear();s.dictionary.clear();s.meta.put({...defaultMeta(),revision:m.revision+1,pendingRevision:m.pendingRevision+1},'state')}));location.reload()});
   $('forgeStoragePersist').onclick=run(async()=>{const granted=await navigator.storage?.persist?.();alert(granted?'Browser granted persistent storage.':'Browser did not grant persistent storage. Keep a backup.')});
   void test();void stats().catch(e=>{$('forgeStorageStatus').textContent=e.message});
 });
})();
