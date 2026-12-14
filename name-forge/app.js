const API='/api/names';let all=[],offset=0,loading=false,exhausted=false,englishWords=null,englishLoading=null;const $=id=>document.getElementById(id);
const WATCH_KEY='runeNameForge.watched.v1';
const RELEASE_KEY='runeNameForge.confirmedReleases.v1';
const PREFS_KEY='runeNameForge.filters.v1';
function loadPrefs(){try{return JSON.parse(localStorage.getItem(PREFS_KEY)||'{}')}catch{return {}}}
function savePrefs(){const ids=['length','months','chars','sort','spaces','english','hideCaseOnly','lowercaseI','disableFilters'];const prefs={changeMode,filter:$('filter')?.value||''};ids.forEach(id=>{const el=$(id);if(el)prefs[id]=el.type==='checkbox'?el.checked:el.value});localStorage.setItem(PREFS_KEY,JSON.stringify(prefs))}
async function restorePrefs(){const p=loadPrefs();if(typeof p.filter==='string')$('filter').value=p.filter.slice(0,100);['length','months','chars','sort'].forEach(id=>{if(p[id]!=null&&$(id))$(id).value=p[id]});['spaces','hideCaseOnly','lowercaseI','disableFilters'].forEach(id=>{if(typeof p[id]==='boolean'&&$(id))$(id).checked=p[id]});if(p.english===true&&$('english')){try{await loadEnglish();$('english').checked=true}catch{ $('english').checked=false }}setChangeMode(p.changeMode==='recent'?'recent':'refined')}

function openSettings(){document.body.classList.add('settings-open');$('settingsPanel').classList.add('open');$('settingsPanel').setAttribute('aria-hidden','false');$('settingsBackdrop').classList.remove('hidden')}
function closeSettings(){document.body.classList.remove('settings-open');$('settingsPanel').classList.remove('open');$('settingsPanel').setAttribute('aria-hidden','true');$('settingsBackdrop').classList.add('hidden')}

let changeMode='refined';
let watched=loadWatched();
let confirmedReleases=loadConfirmedReleases();
let watchView='watching';
function loadConfirmedReleases(){
  try{
    const raw=localStorage.getItem(RELEASE_KEY);
    if(raw!==null){
      const saved=JSON.parse(raw);
      if(Array.isArray(saved))return saved.filter(x=>x&&x.name&&x.changedAt&&x.confirmedAt);
    }
  }catch{}
  const seed=[];
  try{localStorage.setItem(RELEASE_KEY,JSON.stringify(seed))}catch{}
  return seed;
}
function saveConfirmedReleases(){
  try{localStorage.setItem(RELEASE_KEY,JSON.stringify(confirmedReleases))}catch{}
  renderConfirmedReleases();
  renderWatched();
}
function releaseKey(name,changedAt){return cleanName(name).toLowerCase()+'|'+String(changedAt||'')}
function confirmedReleaseFor(item){return confirmedReleases.find(r=>releaseKey(r.name,r.changedAt)===releaseKey(item.name,item.resolvedAt))}
function observedDays(changedAt,confirmedAt){return (new Date(confirmedAt).getTime()-new Date(changedAt).getTime())/86400000}
function priorHeldDaysFor(item){
  if(!item?.resolvedAt)return null;
  const history=watchedHistory(item);
  const currentTime=new Date(item.resolvedAt).getTime();
  const target=cleanName(item.name).toLowerCase();
  let acquired=null;
  for(const r of history){
    if(cleanName(r.newName).toLowerCase()===target&&new Date(r.resolvedAt).getTime()<currentTime)acquired=r;
  }
  if(!acquired)return null;
  return (currentTime-new Date(acquired.resolvedAt).getTime())/86400000;
}
function confirmRelease(item){
  if(!item?.resolvedAt)return;
  const existing=confirmedReleaseFor(item);
  if(existing)return;
  if(!window.confirm('Record “'+cleanName(item.name)+'” as confirmed available right now? This will save a real release observation for future timing comparisons.'))return;
  const info=watchedHistoryInfo(item),prior=priorHeldDaysFor(item);
  confirmedReleases.push({
    name:cleanName(item.name),
    newName:cleanName(item.newName||''),
    changedAt:item.resolvedAt,
    confirmedAt:new Date().toISOString(),
    historyChanges:info.history.length,
    frequentChanger:info.frequent,
    priorHeldDays:Number.isFinite(prior)?prior:null
  });
  saveConfirmedReleases();
  renderWatched();
}
const watchPrefsKey='runeNameForge.watchPreferences.v1';
function readWatchPrefs(){try{return JSON.parse(localStorage.getItem(watchPrefsKey)||'{}')||{}}catch{return {}}}
function saveWatchPrefs(){try{localStorage.setItem(watchPrefsKey,JSON.stringify({view:watchView,sort:$('watchSort')?.value||'stars'}))}catch{}}
function setWatchView(view){
  watchView=view==='released'?'released':'watching';
  $('watchingTab')?.classList.toggle('active',watchView==='watching');
  $('releasedTab')?.classList.toggle('active',watchView==='released');
  $('watchingView')?.classList.toggle('active',watchView==='watching');
  $('releasedView')?.classList.toggle('active',watchView==='released');
}
function renderConfirmedReleases(){
  const host=$('confirmedReleases');
  if(!host)return;
  const rows=[...confirmedReleases].sort((a,b)=>new Date(b.confirmedAt)-new Date(a.confirmedAt));
  if($('releasedCount'))$('releasedCount').textContent=rows.length;
  if(!rows.length){host.innerHTML='<div class="released-empty">No confirmed releases yet.</div>';host.classList.remove('hidden');return}
  host.classList.remove('hidden');
  const avg=rows.reduce((sum,r)=>sum+observedDays(r.changedAt,r.confirmedAt),0)/rows.length;
  host.innerHTML='<div class="confirmed-release-head"><div><strong>Release observations</strong><span>'+rows.length+' confirmed · '+avg.toFixed(1)+'d average reservation</span></div></div><div class="confirmed-release-list">'+rows.map(r=>{
    const days=observedDays(r.changedAt,r.confirmedAt);
    const held=Number.isFinite(r.priorHeldDays)?' · held ~'+r.priorHeldDays.toFixed(1)+'d before change':'';
    const frequent=r.frequentChanger?' · frequent changer':'';
    return '<div class="confirmed-release-row"><div><strong>'+esc(r.name)+'</strong><span>'+days.toFixed(1)+'d reserved'+held+frequent+'</span><small>Changed '+fmtDateTime(r.changedAt)+' · confirmed '+fmtDateTime(r.confirmedAt)+'</small></div><button type="button" data-remove-release="'+encodeURIComponent(releaseKey(r.name,r.changedAt))+'" title="Remove observation">×</button></div>';
  }).join('')+'</div>';
  host.querySelectorAll('[data-remove-release]').forEach(b=>b.onclick=()=>{const k=decodeURIComponent(b.dataset.removeRelease);const r=confirmedReleases.find(x=>releaseKey(x.name,x.changedAt)===k);if(!r||!window.confirm('Remove the confirmed release observation for “'+cleanName(r.name)+'”?'))return;confirmedReleases=confirmedReleases.filter(x=>releaseKey(x.name,x.changedAt)!==k);saveConfirmedReleases();renderWatched()});
}
function loadWatched(){try{return JSON.parse(localStorage.getItem(WATCH_KEY)||'[]').filter(x=>x&&x.name)}catch{return []}}
function saveWatched(){localStorage.setItem(WATCH_KEY,JSON.stringify(watched));renderWatched()}
function watchKey(name,resolvedAt){return cleanName(name).toLowerCase()+'|'+(resolvedAt||'manual')}
function isWatched(name,resolvedAt){const k=watchKey(name,resolvedAt);return watched.some(x=>watchKey(x.name,x.resolvedAt)===k)}
function toggleWatch(name,newName,resolvedAt){const k=watchKey(name,resolvedAt),i=watched.findIndex(x=>watchKey(x.name,x.resolvedAt)===k);if(i>=0){watched.splice(i,1);watchedChecks.delete(k);saveWatchedChecks()}else watched.push({name:cleanName(name),newName:cleanName(newName),resolvedAt,addedAt:new Date().toISOString()});saveWatched();render();if(i<0)void checkWatchedName(watched[watched.length-1])}
function addMonths(date,n){const d=new Date(date),day=d.getUTCDate();d.setUTCMonth(d.getUTCMonth()+n);if(d.getUTCDate()!==day)d.setUTCDate(0);return d}
function fmtDate(d){return new Date(d).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}
function fmtDateTime(d){return new Date(d).toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}
const WATCH_CHECKS_KEY='runeNameForge.watchedChecks.v1';
function loadWatchedChecks(){try{return new Map(Object.entries(JSON.parse(localStorage.getItem(WATCH_CHECKS_KEY)||'{}')))}catch{return new Map()}}
function saveWatchedChecks(){try{localStorage.setItem(WATCH_CHECKS_KEY,JSON.stringify(Object.fromEntries(watchedChecks)))}catch{}}
const watchedChecks=loadWatchedChecks();
for(const [k,v] of watchedChecks)if(v?.state==='checking')watchedChecks.delete(k);
const WATCH_INTERVAL=600000,watchQueue=new Map();let watchRunning=null,watchActiveKey=null,watchCooldownUntil=0,watchLastEntry=0,watchLastRequest=0,watchLastTracker=0;
function watchCandidate(item){const c=watchedChecks.get(watchKey(item.name,item.resolvedAt));return c?.version===2&&['candidate','possible'].includes(c.state)}

function daysUntil(date){
  const diff=Math.ceil((new Date(date).getTime()-Date.now())/86400000);
  if(diff===0)return 'today';
  if(diff===1)return 'in 1 day';
  if(diff>1)return 'in '+diff+' days';
  if(diff===-1)return '1 day ago';
  return Math.abs(diff)+' days ago';
}

function watchPriority(item){
  const changed=new Date(item.resolvedAt);
  const ageDays=Math.floor((Date.now()-changed.getTime())/86400000);
  const sixMonth=addMonths(changed,6);
  const daysToSix=Math.ceil((sixMonth.getTime()-Date.now())/86400000);
  if(daysToSix<=14)return {rank:0,label:daysToSix<0?'Past 6-month mark':'6-month window soon',className:'urgent'};
  if(ageDays>=120)return {rank:1,label:'5–6 month window',className:'high'};
  if(ageDays>=90)return {rank:2,label:'3+ months old',className:'high'};
  if(ageDays>=35)return {rank:3,label:'Past 35-day minimum',className:''};
  return {rank:4,label:'Still inside 35 days',className:''};
}

function watchedHistory(item){
  if(item.manual||!item.resolvedAt)return [];
  const targetOld=cleanName(item.name).toLowerCase(),targetNew=cleanName(item.newName).toLowerCase(),targetTime=new Date(item.resolvedAt).getTime();
  const current=all.find(r=>cleanName(r.oldName).toLowerCase()===targetOld&&cleanName(r.newName).toLowerCase()===targetNew&&new Date(r.resolvedAt).getTime()===targetTime)||{oldName:item.name,newName:item.newName,resolvedAt:item.resolvedAt};
  const history=[current];let cursor=cleanName(current.oldName).toLowerCase(),before=targetTime,guard=0;
  while(cursor&&guard++<25){
    const prev=all.filter(r=>cleanName(r.newName).toLowerCase()===cursor&&new Date(r.resolvedAt).getTime()<before).sort((x,y)=>new Date(y.resolvedAt)-new Date(x.resolvedAt))[0];
    if(!prev)break;history.unshift(prev);cursor=cleanName(prev.oldName).toLowerCase();before=new Date(prev.resolvedAt).getTime();
  }
  return history;
}
function watchedHistoryInfo(item){
  const history=watchedHistory(item),past=Math.max(0,history.length-1);
  return {history,past,frequent:past>=2};
}
function watchChainAlert(item){
  if(item.manual||!item.resolvedAt||!item.newName)return null;
  const nextName=cleanName(item.newName),start=new Date(item.resolvedAt).getTime();
  const matches=all.filter(r=>cleanName(r.oldName).toLowerCase()===nextName.toLowerCase()&&new Date(r.resolvedAt).getTime()>start).sort((a,b)=>new Date(a.resolvedAt)-new Date(b.resolvedAt));
  if(!matches.length)return null;
  const next=matches[0],caseOnly=cleanName(next.oldName).toLowerCase()===cleanName(next.newName).toLowerCase();
  return {type:caseOnly?'case':'second',oldName:cleanName(next.oldName),newName:cleanName(next.newName),resolvedAt:next.resolvedAt};
}
function watchedMilestones(changed){
  const min=new Date(changed.getTime()+35*86400000);
  return [
    ['35d minimum',min,'Official minimum'],
    ['3 months',addMonths(changed,3),'Tracking checkpoint'],
    ['4 months',addMonths(changed,4),'Tracking checkpoint'],
    ['5 months',addMonths(changed,5),'Tracking checkpoint'],
    ['6 months',addMonths(changed,6),'Official maximum']
  ];
}

function renderWatched(){
  const host=$('watchedResults'),count=$('watchCount'),summary=$('watchSummary');
  const openHistoryKeys=new Set(host?[...host.querySelectorAll('.watch-history-panel[data-history-panel]')].map(p=>p.dataset.historyPanel):[]);
  const activeWatched=watched.filter(x=>!confirmedReleaseFor(x));
  if(count)count.textContent=activeWatched.length;
  if($('watchingCount'))$('watchingCount').textContent=activeWatched.length;
  if($('releasedCount'))$('releasedCount').textContent=confirmedReleases.length;
  if(!host)return;
  const dated=activeWatched.filter(x=>x.resolvedAt);
  const sort=$('watchSort')?.value||'stars';
  const rows=[...activeWatched].sort((a,b)=>{
    const candidateOrder=Number(watchCandidate(b))-Number(watchCandidate(a));if(candidateOrder)return candidateOrder;
    const aa=watchChainAlert(a),ba=watchChainAlert(b),ar=aa?(aa.type==='second'?2:1):0,br=ba?(ba.type==='second'?2:1):0;if(br!==ar)return br-ar;
    if(sort==='stars'){const d=(Number(b.rating)||0)-(Number(a.rating)||0);if(d)return d;const ad=a.resolvedAt?new Date(a.resolvedAt).getTime():Infinity,bd=b.resolvedAt?new Date(b.resolvedAt).getTime():Infinity;return ad-bd||cleanName(a.name).localeCompare(cleanName(b.name))}
    if(sort==='az')return cleanName(a.name).localeCompare(cleanName(b.name));
    if(sort==='newest')return (b.resolvedAt?new Date(b.resolvedAt).getTime():-Infinity)-(a.resolvedAt?new Date(a.resolvedAt).getTime():-Infinity);
    if(sort==='oldest')return (a.resolvedAt?new Date(a.resolvedAt).getTime():Infinity)-(b.resolvedAt?new Date(b.resolvedAt).getTime():Infinity);
    if(!a.resolvedAt&&!b.resolvedAt)return cleanName(a.name).localeCompare(cleanName(b.name));
    if(!a.resolvedAt)return 1;if(!b.resolvedAt)return -1;
    const pa=watchPriority(a),pb=watchPriority(b);return pa.rank-pb.rank||new Date(a.resolvedAt)-new Date(b.resolvedAt);
  });
  const urgent=dated.filter(x=>watchPriority(x).rank===0).length;
  const mature=dated.filter(x=>Math.floor((Date.now()-new Date(x.resolvedAt))/86400000)>=35).length;
  const absent=activeWatched.filter(watchCandidate).length;
  if(summary)summary.innerHTML='<div class="watch-summary-card"><strong>'+urgent+'</strong><span>Near / past 6 months</span></div><div class="watch-summary-card"><strong>'+mature+'</strong><span>Past 35-day minimum</span></div><div class="watch-summary-card"><strong>'+absent+'</strong><span>Possible releases</span></div>';
  host.innerHTML=rows.map(x=>{
    const hasDate=Boolean(x.resolvedAt),changed=hasDate?new Date(x.resolvedAt):null;
    const priority=hasDate?watchPriority(x):{label:'No date',className:'neutral'};
    const milestones=hasDate?watchedMilestones(changed):[],nextIndex=milestones.findIndex(([,d])=>d>Date.now());
    const key=watchKey(x.name,x.resolvedAt),check=watchedChecks.get(key);
    const chainAlert=watchChainAlert(x),historyInfo=watchedHistoryInfo(x),release=confirmedReleaseFor(x);
    const checking=watchActiveKey===key||watchQueue.has(key),candidate=watchCandidate(x);
    const checkLabel=checking?'Checking…':check?.state==='found'?(check.source==='wom'?'Tracker match':check.source?'Taken · '+(check.source==='rs'?'RS':'OSRS')+' HiScores':'On HiScores · recheck needed'):check?.version===2&&check.state==='candidate'?'Possible release':check?.version===2&&check.state==='possible'?'Possible release · partial check':check?.state==='absent'?'Recheck needed':check?.state==='error'?'Check failed':'Not checked';
    const checkInfo=check?.checkedAt?'Last checked '+fmtDateTime(check.checkedAt):'';
    const candidateNote=check?.state==='candidate'?(check.historical?'The player tracker records this as a previous name.':'No current match on either HiScores or the OSRS player tracker.'):check?.state==='possible'?'Not found on either HiScores; the player tracker could not be checked.':'';
    const meta=x.manual?(hasDate?'Manually added · change date '+fmtDate(changed)+' · '+when(changed):'Manually added · no change date'):'Changed to <strong class="watch-new-name">'+esc(x.newName||'unknown')+'</strong> · Recorded '+fmtDateTime(changed)+' · '+when(changed);
    return '<div class="watch-card '+(hasDate?'':'no-date ')+'priority-'+priority.className+(candidate?' watch-release-candidate':'')+'"><div class="watch-head"><div><div class="watch-name-row"><div class="watch-name">'+esc(x.name)+'</div>'+(historyInfo.history.length?'<button type="button" class="watch-history-btn '+(historyInfo.frequent?'frequent':'')+'" data-history="'+encodeURIComponent(key)+'" title="'+(historyInfo.frequent?'Frequent name changer — view history':'View name history')+'">'+(historyInfo.frequent?'!':'Name history')+'</button>':'')+'</div><div class="watch-meta">'+meta+'</div><div class="watch-rating" data-rating-key="'+encodeURIComponent(key)+'">'+[1,2,3,4,5].map(n=>'<button type="button" class="rating-star '+(n<=(Number(x.rating)||0)?'filled':'')+'" data-rate="'+n+'" title="'+n+' star'+(n===1?'':'s')+'">★</button>').join('')+'<button type="button" class="rating-clear '+((Number(x.rating)||0)?'':'hidden')+'" data-rate="0" title="Clear rating">×</button></div><div class="watch-statusline"><span class="watch-pill '+priority.className+'">'+priority.label+'</span><span class="watch-pill '+(checking?'checking':candidate?'candidate':(check?.state||''))+'">'+checkLabel+'</span></div>'+(checkInfo?'<small class="watch-last-check" title="'+esc(check?.message||'')+'">'+esc(checkInfo)+'</small>':'')+'</div><div class="watch-actions">'+(hasDate?(release?'<span class="watch-release-badge" title="Confirmed available '+fmtDateTime(release.confirmedAt)+'">Released '+observedDays(release.changedAt,release.confirmedAt).toFixed(1)+'d</span>':'<button class="watch-confirm-release" data-confirm-release="'+encodeURIComponent(key)+'" type="button" title="Record this name as confirmed available">Confirm release</button>'):'')+'<button class="watch-check" data-watch-check="'+encodeURIComponent(key)+'" type="button"'+(checking?' disabled':'')+'>Check name</button><button class="watch-btn active" data-unwatch="'+encodeURIComponent(key)+'" title="Remove from watched">★</button></div></div>'+(candidate?'<div class="watch-candidate-banner"><strong>Check in-game now</strong><span>'+esc(candidateNote)+' The name may still be reserved. <a href="https://secure.runescape.com/m=displaynames/name" target="_blank" rel="noopener noreferrer">Verify availability ↗</a></span></div>':'')+(hasDate?'<div class="release-grid">'+milestones.map(([label,d,note],i)=>'<div class="release-date '+(d<=new Date()?'passed ':'')+(i===nextIndex?'next':'')+'"><strong>'+label+'</strong><span>'+fmtDate(d)+'</span><span class="countdown">'+note+' · '+daysUntil(d)+'</span></div>').join('')+'</div>':'')+(chainAlert?'<div class="watch-chain-alert '+chainAlert.type+'"><span class="watch-chain-icon">'+(chainAlert.type==='second'?'🔔':'!')+'</span><div><strong>'+(chainAlert.type==='second'?'Second name change detected':'Case-only name change detected')+'</strong><span>'+esc(chainAlert.oldName)+' → '+esc(chainAlert.newName)+' · '+fmtDateTime(chainAlert.resolvedAt)+'</span><small>'+(chainAlert.type==='second'?'The account changed names again. Check the original watched name now; this is a strong release signal, not proof of availability.':'The follow-up change only changed capitalization. Treat the original watched name as still unavailable/reserved unless separately confirmed.')+'</small></div></div>':'')+(x.note?'<div class="watch-note">'+esc(x.note)+'</div>':'')+'<div class="watch-note-actions"><button class="watch-note-btn" data-note="'+encodeURIComponent(key)+'" type="button">'+(x.note?'Edit note':'Add note')+'</button></div></div>';
  }).join('')||'<div class="fineprint">No watched names yet. Star a name in Previous Names or add one manually above.</div>';
  host.querySelectorAll('[data-history]').forEach(b=>b.onclick=()=>{const k=decodeURIComponent(b.dataset.history),item=watched.find(x=>watchKey(x.name,x.resolvedAt)===k),card=b.closest('.watch-card');if(!item||!card)return;const old=card.querySelector('.watch-history-panel');if(old){old.remove();return}const info=watchedHistoryInfo(item),rows=info.history.slice().reverse().map((r,i)=>'<div class="watch-history-row"><span class="watch-history-dot"></span><div><strong>'+esc(cleanName(r.oldName))+' → '+esc(cleanName(r.newName))+'</strong><small>'+fmtDateTime(r.resolvedAt)+(i===0?' · watched change':'')+'</small></div></div>').join('');const panel=document.createElement('div');panel.className='watch-history-panel';panel.dataset.historyPanel=k;panel.innerHTML='<div class="watch-history-head"><div><strong>Name-change history</strong><span>'+info.history.length+' recorded change'+(info.history.length===1?'':'s')+' found in this chain</span></div><button type="button" aria-label="Close">×</button></div>'+rows+'<small class="watch-history-note">Based on the name-change records currently stored in your local cache. Older changes may be missing.</small>';card.querySelector('.watch-head').insertAdjacentElement('afterend',panel);panel.querySelector('button').onclick=()=>panel.remove()});
  openHistoryKeys.forEach(k=>{const b=host.querySelector('[data-history="'+CSS.escape(encodeURIComponent(k))+'"]');if(b)b.click()});
  host.querySelectorAll('[data-unwatch]').forEach(b=>b.onclick=()=>{const k=decodeURIComponent(b.dataset.unwatch),item=watched.find(x=>watchKey(x.name,x.resolvedAt)===k);if(!item||!window.confirm('Remove “'+cleanName(item.name)+'” from Watched?'))return;watched=watched.filter(x=>watchKey(x.name,x.resolvedAt)!==k);watchedChecks.delete(k);saveWatchedChecks();saveWatched();render()});
  host.querySelectorAll('[data-rating-key]').forEach(group=>group.querySelectorAll('[data-rate]').forEach(btn=>btn.onclick=()=>{const k=decodeURIComponent(group.dataset.ratingKey),item=watched.find(x=>watchKey(x.name,x.resolvedAt)===k);if(!item)return;item.rating=Math.max(0,Math.min(5,Number(btn.dataset.rate)||0));saveWatched();renderWatched()}));
  host.querySelectorAll('[data-confirm-release]').forEach(b=>b.onclick=()=>{const k=decodeURIComponent(b.dataset.confirmRelease),item=watched.find(x=>watchKey(x.name,x.resolvedAt)===k);if(item)confirmRelease(item)});
  host.querySelectorAll('[data-watch-check]').forEach(b=>b.onclick=()=>{const k=decodeURIComponent(b.dataset.watchCheck),item=watched.find(x=>watchKey(x.name,x.resolvedAt)===k);if(item)checkWatchedName(item)});
  host.querySelectorAll('[data-note]').forEach(b=>b.onclick=()=>{
    const k=decodeURIComponent(b.dataset.note),item=watched.find(x=>watchKey(x.name,x.resolvedAt)===k),card=b.closest('.watch-card');
    if(!item||!card)return;
    const actions=b.parentElement;
    actions.insertAdjacentHTML('beforebegin','<div class="watch-note-editor"><textarea maxlength="500" placeholder="Add a note about this name…">'+esc(item.note||'')+'</textarea><div class="watch-note-editor-actions"><button class="watch-note-btn" data-save-note type="button">Save note</button><button class="watch-note-btn" data-cancel-note type="button">Cancel</button></div></div>');
    actions.classList.add('hidden');
    const editor=card.querySelector('.watch-note-editor'),textarea=editor.querySelector('textarea');textarea.focus();
    editor.querySelector('[data-cancel-note]').onclick=()=>{editor.remove();actions.classList.remove('hidden')};
    editor.querySelector('[data-save-note]').onclick=()=>{item.note=textarea.value.trim();saveWatched()};
  });
}

function watchPageActive(){return document.visibilityState!=='hidden'&&$('watched')?.classList.contains('active')}
function watchRender(){if(!$('watchedResults')?.querySelector('.watch-note-editor'))renderWatched()}
function watchStatus(){
  const el=$('watchMonitorStatus'),button=$('checkWatched');
  if(button){button.disabled=!!watchRunning;button.textContent=watchRunning?'Checking…':'Check all'}
  if(!el)return;
  el.textContent=watchCooldownUntil>Date.now()?'Checks paused by rate limit. Retry after '+new Date(watchCooldownUntil).toLocaleTimeString()+'.':watchRunning?'Monitoring '+(watchQueue.size+(watchActiveKey?1:0))+' name(s)…':'Auto-checks on open and every 10 min while Watched Names is visible.';
}
async function watchLookup(path,tracker=false){
  const delay=Math.max(0,watchLastRequest+1000-Date.now(),tracker?watchLastTracker+3500-Date.now():0);
  if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
  if(watchCooldownUntil>Date.now())throw Error('Rate limit cooldown');
  watchLastRequest=Date.now();if(tracker)watchLastTracker=watchLastRequest;
  const r=await fetch(path,{cache:'no-store'}),d=await r.json().catch(()=>null);
  if(r.status===429||d?.upstreamStatus===429||Number.isFinite(d?.retryAfterMs)){
    watchCooldownUntil=Date.now()+Math.max(1000,Number(d?.retryAfterMs)||60000);
    throw Error('Rate limit reached; retry later.');
  }
  if(!r.ok||typeof d?.found!=='boolean')throw Error(d?.error||'Name check unavailable');
  return d;
}
async function watchEvidence(name,lookup=watchLookup){
  let missing=0,errors=[];
  for(const game of ['osrs','rs']){
    try{const d=await lookup('/api/hiscore?name='+encodeURIComponent(name)+'&game='+game);if(d.found)return {state:'found',source:game};missing++}
    catch(e){errors.push(e.message);if(watchCooldownUntil>Date.now())break}
  }
  if(missing!==2)return {state:'error',message:errors.join(' · ')||'HiScores checks incomplete'};
  try{const d=await lookup('/api/forge/profile?name='+encodeURIComponent(name)+'&source=wom',true);if(d.found&&d.historical!==true)return {state:'found',source:'wom'};return {state:'candidate',historical:d.found&&d.historical===true}}
  catch(e){return {state:'possible',message:e.message}}
}
function checkWatchedName(item){
  if(!item||confirmedReleaseFor(item)||watchCooldownUntil>Date.now()){watchStatus();return Promise.resolve()}
  const key=watchKey(item.name,item.resolvedAt);
  if(key!==watchActiveKey&&!watchQueue.has(key))watchQueue.set(key,item);
  return drainWatchQueue();
}
function drainWatchQueue(){
  if(watchRunning)return watchRunning;
  if(!watchQueue.size||watchCooldownUntil>Date.now()){watchStatus();return Promise.resolve()}
  watchRunning=Promise.resolve().then(async()=>{
    while(watchQueue.size&&watchCooldownUntil<=Date.now()){
      const [key,item]=watchQueue.entries().next().value;watchQueue.delete(key);
      if(!watched.some(x=>watchKey(x.name,x.resolvedAt)===key)||confirmedReleaseFor(item))continue;
      watchActiveKey=key;watchStatus();watchRender();
      let evidence;
      try{evidence=await watchEvidence(item.name)}catch(e){evidence={state:'error',message:e.message}}
      if(watched.some(x=>watchKey(x.name,x.resolvedAt)===key)&&!confirmedReleaseFor(item)){
        const prior=watchedChecks.get(key);
        watchedChecks.set(key,{...evidence,version:2,checkedAt:Date.now(),...(evidence.state==='found'?{lastFoundAt:Date.now()}:prior?.lastFoundAt?{lastFoundAt:prior.lastFoundAt}:{})});saveWatchedChecks();
      }
      watchActiveKey=null;watchRender();
    }
    if(watchCooldownUntil>Date.now())watchQueue.clear();
  }).finally(()=>{watchRunning=null;watchActiveKey=null;watchStatus();watchRender()});
  watchStatus();return watchRunning;
}
function checkAllWatched(dueOnly=false){
  if(watchCooldownUntil>Date.now()){watchStatus();return Promise.resolve()}
  for(const item of watched.filter(x=>!confirmedReleaseFor(x))){
    const key=watchKey(item.name,item.resolvedAt),prior=watchedChecks.get(key);
    if(key!==watchActiveKey&&!watchQueue.has(key)&&(!dueOnly||prior?.version!==2||Date.now()-(prior?.checkedAt||0)>=WATCH_INTERVAL))watchQueue.set(key,item);
  }
  return drainWatchQueue();
}
function scheduleWatchCheck(onEntry=false){
  if(!watchPageActive()||$('watchedResults')?.querySelector('.watch-note-editor'))return;
  const force=onEntry&&Date.now()-watchLastEntry>30000;
  if(force)watchLastEntry=Date.now();
  void checkAllWatched(!force);
}

document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab,.tabpanel').forEach(x=>x.classList.remove('active'));b.classList.add('active');$(b.dataset.tab).classList.add('active');if(b.dataset.tab==='watched')scheduleWatchCheck(true)});
document.querySelectorAll('[data-watch-view]').forEach(b=>b.onclick=()=>{setWatchView(b.dataset.watchView);saveWatchPrefs()});
function cutoff(){const v=$('months').value;if(v==='latest')return new Date(0);const d=new Date();d.setMonth(d.getMonth()-Number(v));return d}
function cleanName(n){return String(n??'').normalize('NFKC').trim()}
function validName(raw){const n=cleanName(raw),len=Math.max(1,Math.min(12,Number($('length').value)||3));if(n.length!==len)return false;const mode=$('chars').value,spaces=$('spaces').checked;if(mode==='letters'&&!(spaces?/^[a-z ]+$/i:/^[a-z]+$/i).test(n))return false;if(mode==='alnum'&&!(spaces?/^[a-z0-9 ]+$/i:/^[a-z0-9]+$/i).test(n))return false;return true}
function when(d){const days=Math.floor((Date.now()-new Date(d))/86400000);return days===0?'today':days===1?'1 day ago':days+' days ago'}
async function loadEnglish() {
  if (englishWords) return englishWords;
  if (englishLoading) return englishLoading;

  englishLoading = (async () => {
    const response = await fetch("/api/dictionary?v=3", { cache: "no-store" });
    if (!response.ok) {
      let message = "Dictionary unavailable";
      try {
        const error = await response.json();
        if (error?.error) message = error.error;
      } catch {}
      throw new Error(message);
    }

    const text = await response.text();
    englishWords = new Set(
      text
        .split(/\r?\n/)
        .map((word) => word.trim().toLowerCase())
        .filter(Boolean)
    );

    const lengthCounts = {};
    for (const word of englishWords) {
      lengthCounts[word.length] = (lengthCounts[word.length] || 0) + 1;
    }

    if (
      englishWords.size < 100000 ||
      !lengthCounts[5] ||
      !lengthCounts[6] ||
      !lengthCounts[7] ||
      !lengthCounts[8] ||
      !lengthCounts[9]
    ) {
      englishWords = null;
      throw new Error("English dictionary is incomplete. Restart Rune Name Forge and try again.");
    }

    return englishWords;
  })().finally(() => {
    englishLoading = null;
  });

  return englishLoading;
}
function displayName(name){const n=cleanName(name);return $('lowercaseI')?.checked?n.replace(/I/g,'i'):n}
function render(){renderWatched();let q=$('filter').value.trim().toLowerCase();const filtersDisabled=changeMode==='recent'&&$('disableFilters').checked;let rows=all.filter(x=>{if(new Date(x.resolvedAt)<cutoff())return false;if(filtersDisabled){const caseOnly=cleanName(x.oldName).toLowerCase()===cleanName(x.newName).toLowerCase();return !$('hideCaseOnly').checked||!caseOnly}const n=cleanName(x.oldName);const mode=$('chars').value,spaces=$('spaces').checked;const charsOk=mode==='letters'?(spaces?/^[a-z ]+$/i:/^[a-z]+$/i).test(n):(spaces?/^[a-z0-9 ]+$/i:/^[a-z0-9]+$/i).test(n);const matchesName=changeMode==='recent'?charsOk:(q?n.toLowerCase().includes(q):validName(n));const searchOk=!q||n.toLowerCase().includes(q);const caseOnly=cleanName(x.oldName).toLowerCase()===cleanName(x.newName).toLowerCase();return matchesName&&(changeMode!=='recent'||searchOk)&&(!$('hideCaseOnly').checked||!caseOnly)&&(!$('english').checked||(englishWords&&englishWords.has(n.toLowerCase())))});const sort=$('sort').value;rows.sort((a,b)=>sort==='az'?cleanName(a.oldName).localeCompare(cleanName(b.oldName)):sort==='oldest'?new Date(a.resolvedAt)-new Date(b.resolvedAt):new Date(b.resolvedAt)-new Date(a.resolvedAt));const total=rows.length;if(changeMode==='recent'&&rows.length>250)rows=rows.slice(0,250);$('count').textContent=total+' matches'+(changeMode==='recent'&&total>rows.length?' · showing '+rows.length:'');$('results').innerHTML=rows.map(x=>{const days=Math.floor((Date.now()-new Date(x.resolvedAt))/86400000);return '<div class="row"><button class="watch-btn '+(isWatched(x.oldName,x.resolvedAt)?'active':'')+'" data-watch="'+encodeURIComponent(JSON.stringify([cleanName(x.oldName),cleanName(x.newName),x.resolvedAt]))+'" title="'+(isWatched(x.oldName,x.resolvedAt)?'Remove from watched':'Watch name')+'">'+(isWatched(x.oldName,x.resolvedAt)?'★':'☆')+'</button><div class="old '+($('english').checked&&!filtersDisabled?'word-definition':'')+'" '+($('english').checked&&!filtersDisabled?'data-define="'+encodeURIComponent(cleanName(x.oldName))+'" title="Show definition"':'')+'>'+esc(displayName(x.oldName))+(days>=35?'<span class="tag">35d+</span>':'')+'</div><div class="arrow">→</div><div class="new">'+esc(displayName(x.newName))+'</div><div class="date">'+fmtDateTime(x.resolvedAt)+'</div><div class="age '+(days>=35?'ready':'')+'">'+when(x.resolvedAt)+'</div></div>'}).join('')||'<div class="fineprint">No matching previous names in the loaded WOM records.</div>';$('results').querySelectorAll('[data-watch]').forEach(b=>b.onclick=()=>{const [name,newName,resolvedAt]=JSON.parse(decodeURIComponent(b.dataset.watch));toggleWatch(name,newName,resolvedAt)});$('results').querySelectorAll('[data-define]').forEach(el=>el.onclick=e=>showDefinition(decodeURIComponent(el.dataset.define),e.currentTarget))}
const definitionCache=new Map();
function positionDefinitionPopup(anchor){const p=$('definitionPopup'),r=anchor.getBoundingClientRect(),pad=10;p.style.left=Math.min(Math.max(pad,r.left),window.innerWidth-p.offsetWidth-pad)+'px';let top=r.bottom+8;if(top+p.offsetHeight>window.innerHeight-pad)top=Math.max(pad,r.top-p.offsetHeight-8);p.style.top=top+'px'}
function definitionGoogleUrl(word){return 'https://www.google.com/search?q='+encodeURIComponent('define:'+word)}
function closeDefinition(){const p=$('definitionPopup');p.classList.add('hidden');p.innerHTML=''}
async function showDefinition(word,anchor){const p=$('definitionPopup');p.classList.remove('hidden');p.innerHTML='<div class="definition-popup-loading">Looking up <strong>'+esc(word)+'</strong>…</div>';positionDefinitionPopup(anchor);try{let entry=definitionCache.get(word.toLowerCase());if(!entry){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);let r;try{r=await fetch('/api/definition?word='+encodeURIComponent(word),{cache:'no-store',signal:controller.signal})}finally{clearTimeout(timer)}if(!r.ok)throw new Error('No definition found');const data=await r.json();entry={partOfSpeech:data.partOfSpeech||'',definition:data.definition};definitionCache.set(word.toLowerCase(),entry)}p.innerHTML='<div class="definition-popup-head"><div><div class="definition-popup-word">'+esc(word)+'</div>'+(entry.partOfSpeech?'<div class="definition-popup-pos">'+esc(entry.partOfSpeech)+'</div>':'')+'</div><button class="definition-popup-close" type="button" aria-label="Close">×</button></div><div class="definition-popup-text">'+esc(entry.definition)+'</div><a class="definition-popup-link" href="'+definitionGoogleUrl(word)+'" target="_blank" rel="noreferrer">More definitions on Google ↗</a>'}catch(e){p.innerHTML='<div class="definition-popup-head"><div class="definition-popup-word">'+esc(word)+'</div><button class="definition-popup-close" type="button" aria-label="Close">×</button></div><div class="definition-popup-text definition-popup-error">Definition lookup failed: '+esc(e.name==='AbortError'?'request timed out':e.message)+'</div><a class="definition-popup-link" href="'+definitionGoogleUrl(word)+'" target="_blank" rel="noreferrer">Look up on Google ↗</a>'}p.querySelector('.definition-popup-close')?.addEventListener('click',closeDefinition);positionDefinitionPopup(anchor)}
document.addEventListener('click',e=>{const p=$('definitionPopup');if(!p||p.classList.contains('hidden')||p.contains(e.target)||e.target.closest?.('[data-define]'))return;closeDefinition()});
window.addEventListener('resize',closeDefinition);window.addEventListener('scroll',closeDefinition,{passive:true});
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function cacheRangeText(){if(!all.length)return '';let oldest=null,newest=null;for(const r of all){const t=new Date(r.resolvedAt).getTime();if(!Number.isFinite(t))continue;if(oldest===null||t<oldest)oldest=t;if(newest===null||t>newest)newest=t}if(oldest===null)return '';const opts={year:'numeric',month:'short',day:'numeric'};return ' · history '+new Date(oldest).toLocaleDateString(undefined,opts)+' → '+new Date(newest).toLocaleDateString(undefined,opts)}
let cacheRevision=null;
async function loadCache(){try{const r=await fetch('/api/cache'+(cacheRevision===null?'':'?revision='+cacheRevision));if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||'Name history API unavailable');const d=await r.json();if(d.unchanged)return false;cacheRevision=d.revision??null;const firstRecords=!all.length;all=Array.isArray(d.records)?d.records:[];if(firstRecords&&all.length)window.dispatchEvent(new Event('forge-wom-cache-ready'));$('status').textContent=all.length.toLocaleString()+' recorded changes cached locally'+cacheRangeText()+(d.complete?' · full name history cached':'')+(d.lastSync?' · updated '+when(d.lastSync):'');render();if(typeof renderForge==='function')renderForge();return true}catch(e){$('status').textContent='Local cache unavailable';$('error').textContent=e.message;$('error').classList.remove('hidden')}}
let progressTimer=null;
async function refreshProgress(){try{const r=await fetch('/api/sync-status');const s=await r.json();if(!r.ok)throw Error(s.error||'Storage unavailable');if(s.running){$('stop').classList.remove('hidden');const phase=s.phase==='history'?'Scanning older history':s.phase==='latest'?'Updating latest changes':'Checking recent changes';const detail=s.phase==='history'?' · resume offset '+Number(s.offset||0).toLocaleString():'';$('status').textContent=phase+'… '+Number(s.total).toLocaleString()+' cached'+cacheRangeText()+' · '+Number(s.added).toLocaleString()+' new · page '+s.pages+detail;await loadCache();$('status').textContent=phase+'… '+Number(s.total).toLocaleString()+' cached'+cacheRangeText()+' · '+Number(s.added).toLocaleString()+' new · page '+s.pages+detail;return}loading=false;$('refresh').disabled=false;$('stop').classList.add('hidden');clearInterval(progressTimer);progressTimer=null;await loadCache();if(s.error){$('error').textContent='Cache update stopped: '+s.error+'. Cached results are still available.';$('error').classList.remove('hidden')}else $('status').textContent=Number(s.total).toLocaleString()+' recorded changes saved on device'+cacheRangeText()+(s.stopped?' · update stopped':s.lastSync?' · updated '+when(s.lastSync):' · update to download history')}catch(e){$('status').textContent='Checking cache progress…'}}
async function fetchPage(){if(loading)return;loading=true;$('refresh').disabled=true;$('error').classList.add('hidden');try{const scope=$('months')?.value==='latest'?'latest':'history';const r=await fetch('/api/sync?mode='+scope);if(!r.ok)throw new Error('Could not start cache update');$('status').textContent=scope==='latest'?'Checking for latest name changes…':'Continuing older name history…';if(progressTimer)clearInterval(progressTimer);progressTimer=setInterval(refreshProgress,1500);setTimeout(refreshProgress,250)}catch(e){loading=false;$('refresh').disabled=false;$('error').textContent=e.message;$('error').classList.remove('hidden')}}
function setChangeMode(mode){
  changeMode=mode==='recent'?'recent':'refined';
  $('refinedMode').classList.toggle('active',changeMode==='refined');
  $('recentMode').classList.toggle('active',changeMode==='recent');
  $('refinedMode').setAttribute('aria-pressed',String(changeMode==='refined'));
  $('recentMode').setAttribute('aria-pressed',String(changeMode==='recent'));
  $('changes').classList.toggle('recent-mode',changeMode==='recent');
  $('changes').classList.toggle('filters-disabled',changeMode==='recent'&&$('disableFilters').checked);
  for(const id of ['spaces','english'])$(id).disabled=changeMode==='recent'&&$('disableFilters').checked;
  savePrefs();render();
}
$('settingsButton').onclick=openSettings;
$('settingsClose').onclick=closeSettings;
$('settingsBackdrop').onclick=closeSettings;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('settingsPanel').classList.contains('open'))closeSettings()});
$('refinedMode').onclick=()=>setChangeMode('refined');
$('recentMode').onclick=()=>setChangeMode('recent');
$('disableFilters').onchange=()=>{
  $('changes').classList.toggle('filters-disabled',changeMode==='recent'&&$('disableFilters').checked);
  for(const id of ['spaces','english'])$(id).disabled=changeMode==='recent'&&$('disableFilters').checked;
  savePrefs();render();
};
function setLength(delta){const el=$('length');el.value=Math.max(1,Math.min(12,(Number(el.value)||3)+delta));render()}
$('lengthDown').onclick=()=>setLength(-1);$('lengthUp').onclick=()=>setLength(1);
$('refresh').onclick=()=>fetchPage();$('stop').onclick=async()=>{$('stop').disabled=true;$('status').textContent='Stopping after the current history page…';try{await fetch('/api/stop',{method:'POST'})}finally{$('stop').disabled=false}};['length','chars','sort','spaces','hideCaseOnly','lowercaseI'].forEach(id=>$(id).onchange=()=>{savePrefs();render()});$('english').onchange=async()=>{if($('english').checked&&!englishWords){$('status').textContent='Loading English dictionary…';try{await loadEnglish()}catch(e){$('english').checked=false;$('error').textContent='Could not load English dictionary: '+e.message;$('error').classList.remove('hidden')}}savePrefs();render()};$('length').oninput=()=>{savePrefs();render()};$('months').onchange=()=>{savePrefs();render()};$('filter').oninput=()=>{savePrefs();render()};
$('watchSort').onchange=()=>{saveWatchPrefs();renderWatched()};
$('checkWatched').onclick=()=>checkAllWatched();
$('manualWatchForm').onsubmit=e=>{
  e.preventDefault();
  const name=cleanName($('manualWatchName').value),dateValue=$('manualWatchDate').value,error=$('manualWatchError');
  error.classList.add('hidden');error.textContent='';
  if(!name||name.length>12){error.textContent='Enter a RuneScape name from 1 to 12 characters.';error.classList.remove('hidden');return}
  const resolvedAt=dateValue?new Date(dateValue+'T12:00:00').toISOString():null;
  if(watched.some(x=>cleanName(x.name).toLowerCase()===name.toLowerCase())){error.textContent='That name is already in your watched list.';error.classList.remove('hidden');return}
  watched.push({name,newName:'',resolvedAt,manual:true,addedAt:new Date().toISOString(),rating:0});
  saveWatched();$('manualWatchName').value='';$('manualWatchDate').value='';void checkWatchedName(watched[watched.length-1]);
};
renderConfirmedReleases();
const restoredWatchPrefs=readWatchPrefs();if([...$('watchSort').options].some(o=>o.value===restoredWatchPrefs.sort))$('watchSort').value=restoredWatchPrefs.sort;
setWatchView(restoredWatchPrefs.view);
renderWatched();
restorePrefs().finally(async()=>{await loadCache();refreshProgress()});

function restoreTabAfterRestart() {
  try {
    const tab = sessionStorage.getItem('runeNameForge.restartTab');
    sessionStorage.removeItem('runeNameForge.restartTab');
    if (tab) [...document.querySelectorAll('.tab')].find(button => button.dataset.tab === tab)?.click();
  } catch {}
}

function watchServerRestart() {
  let instanceId;
  async function check() {
    try {
      const response = await fetch('/api/health', {cache: 'no-store', signal: AbortSignal.timeout(2500)});
      if (response.ok) {
        const next = (await response.json()).instanceId;
        if (typeof next === 'string' && next) {
          if (instanceId && instanceId !== next) {
            try {
              const tab = document.querySelector('.tab.active')?.dataset.tab;
              if (tab) sessionStorage.setItem('runeNameForge.restartTab', tab);
            } catch {}
            location.reload();
            return;
          }
          instanceId = next;
        }
      }
    } catch {}
    setTimeout(check, 3000);
  }
  void check();
}

restoreTabAfterRestart();
watchStatus();
window.addEventListener('DOMContentLoaded',()=>scheduleWatchCheck(true));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')scheduleWatchCheck(true)});
window.addEventListener('pageshow',()=>scheduleWatchCheck(true));
setInterval(()=>{if(watchPageActive())scheduleWatchCheck()},60000);
// Hosted client does not poll the Windows launcher.
