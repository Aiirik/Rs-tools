const forgeDay = 86400000;
const forgeSeenTTL = forgeDay, forgeTakenTTL = 7 * forgeDay, forgeAvailableTTL = 30 * 60000;
const forgeCheckTTL = state => state === 'found' ? forgeDay : 2 * 60 * 60 * 1000;
const forgeScreened = state => ['found','absent','historical'].includes(state);
const forgeCacheKey = 'runeNameForge.forgeChecks.v2';
const forgeSavedKey = 'runeNameForge.forgeShortlist.v1';
const forgeHistoryKey = 'runeNameForge.forgeHistory.v1';
const forgePrefsKey = 'runeNameForge.forgePreferences.v1';
const forgeSources = {
  osrs: {label: 'OSRS HiScores', short: 'OSRS', group: 'hiscores'},
  rs: {label: 'RuneScape HiScores', short: 'RS', group: 'hiscores'},
  profile: {label: 'Jagex Player Data', short: 'Jagex', group: 'profile'},
  wom: {label: 'OSRS player tracker', short: 'OSRS tracker', group: 'wom', delay: 3500}
};
const forgeState = {
  names: [], checks: forgeReadMap(forgeCacheKey), saved: forgeReadMap(forgeSavedKey),
  history: new Map(forgeReadList(forgeHistoryKey).filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&Number.isFinite(x[1]))), wom: new Map(), womSource: null, action: 0,
  run: null, lastRequest: 0, lastWomRequest: 0, cooldowns: new Map(),
  progress: '', message: '', detailName: '', generating:false, batchScanned:false
};

function forgeReadList(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

function forgeReadMap(key) {
  try { return new Map(forgeReadList(key)); } catch { return new Map(); }
}

function forgeStore(key, entries, limit) {
  if (limit) while (entries.size > limit) entries.delete(entries.keys().next().value);
  let serialized=JSON.stringify([...entries]);
  if(key===forgeCacheKey||key===forgeHistoryKey){while(new TextEncoder().encode(serialized).length>110000&&entries.size){const remove=Math.max(1,Math.ceil(entries.size*.08));for(let i=0;i<remove&&entries.size;i++)entries.delete(entries.keys().next().value);serialized=JSON.stringify([...entries])}}
  try { localStorage.setItem(key, serialized); } catch {}
}

function forgeSettings() {
  const value = id => forgeGenerator.clean($(id).value);
  return {
    length: Number($('forgeLength').value), style: value('style'), amount: Number($('amount').value),
    starts: value('forgeStarts'), ends: value('forgeEnds'), include: value('forgeInclude'), avoid: value('forgeAvoid'),
    alphabet: value('forgeAlphabet'), rule: value('forgeRule'), pattern: value('forgePattern'), seed: value('forgeSeed'),
    numbers: $('forgeNumbers').checked, spaces: $('forgeSpaces').checked
  };
}

function forgeRefreshWom() {
  if (forgeState.womSource === all) return;
  const index = new Map();
  for (const record of all) {
    const before = forgeGenerator.nameKey(record.oldName), after = forgeGenerator.nameKey(record.newName);
    const date = Date.parse(record.resolvedAt);
    if(record.status && record.status!=='approved')continue;
    if (before === after || !Number.isFinite(date)) continue;
    if (before) {
      const entry = index.get(before) || {};
      entry.left = Math.max(entry.left || 0, date);
      index.set(before, entry);
    }
    if (after) {
      const entry = index.get(after) || {};
      entry.joined = Math.max(entry.joined || 0, date);
      index.set(after, entry);
    }
  }
  forgeState.wom = index;
  forgeState.womSource = all;
}

function forgeWom(name) {
  const entry = forgeState.wom.get(name);
  if (!entry) return {label: 'No cached name history', level: 0};
  if ((entry.joined || 0) >= (entry.left || 0)) {
    const age=Math.max(0,Math.floor((Date.now()-entry.joined)/forgeDay));
    return {label:'Name history: last seen as a new name '+age+'d ago',level:age<180?3:2,joined:true,age};
  }
  const age = Math.max(0, Math.floor((Date.now() - entry.left) / forgeDay));
  const holdLimit = new Date(entry.left);
  holdLimit.setUTCMonth(holdLimit.getUTCMonth() + 6);
  if (age < 35) return {label: 'Name history: changed away ' + age + 'd ago · likely on hold', level: 3, left:entry.left,age};
  if (Date.now() <= +holdLimit) return {label: 'Name history: changed away ' + age + 'd ago · possible reservation', level: 2,left:entry.left,age};
  return {label: 'Name history: changed away ' + age + 'd ago · outside normal reservation window', level: 1,left:entry.left,age};
}

function forgeEnabledSources() {
  return $('forgeCheckRs').checked ? ['osrs', 'rs', 'profile', 'wom'] : ['osrs', 'profile', 'wom'];
}

function forgeCheckKey(name, source) { return source + ':' + name; }

function forgeCheck(name, source) {
  const entry = forgeState.checks.get(forgeCheckKey(name, source));
  const active = forgeState.run?.active;
  if (active?.name === name && active?.source === source) return 'checking';
  if (!entry) return 'unchecked';
  if (entry.state === 'error') return 'error';
  const history=forgeState.wom.get(name);
  if(Math.max(history?.left||0,history?.joined||0)>entry.at)return 'unchecked';
  if(source==='wom'&&entry.state==='found'&&!entry.womVersion)return 'unchecked';
  return Date.now() - entry.at <= forgeCheckTTL(entry.state) ? entry.state : 'unchecked';
}

function forgeManual(name) {
  const entry=forgeState.saved.get(name);
  if(!entry?.manual||!Number.isFinite(entry.at))return '';
  const change=forgeState.wom.get(name);
  if(Math.max(change?.left||0,change?.joined||0)>entry.at)return '';
  const ttl=entry.manual==='taken'?forgeTakenTTL:forgeAvailableTTL;
  return Date.now()-entry.at<ttl?entry.manual:'';
}
function forgeEvidence(name, sources = forgeEnabledSources()) {
  const checks = Object.fromEntries(Object.keys(forgeSources).map(source => [source, forgeCheck(name, source)]));
  const wom = forgeWom(name), manual = forgeManual(name);
  const matched = Object.keys(checks).find(source => checks[source] === 'found');
  const found = Boolean(matched), historical=checks.wom==='historical';
  const checked = sources.filter(source => forgeScreened(checks[source])).length;
  const complete = !found && checked === sources.length;
  const cleared = complete && !historical;
  const allSources=Object.keys(forgeSources).every(source=>forgeScreened(checks[source]));
  const lead = !found && manual !== 'taken' && (manual === 'available' || (complete && allSources && wom.level<3));
  const strong = lead && cleared && allSources && wom.level===1;
  const missing=Object.keys(forgeSources).filter(source=>!forgeScreened(checks[source]));
  const absent=Object.values(checks).filter(state=>state==='absent').length;
  const provisional=!found&&manual!=='taken'&&!lead&&wom.level<2&&absent>=3&&missing.length===1;
  const missingLabel=missing.map(source=>forgeSources[source].short).join(', ');
  const score = found || manual === 'taken' ? 9 : manual === 'available' ? 0 :
    strong ? 1 : lead && wom.level===0 && !historical ? 2 : lead ? 3 : provisional ? 3.5 :
    wom.level>=3 ? 8 : wom.level===2 ? 7 : checked ? 4 : 5;
  return {name, checks, wom, manual, found, matched, checked, total: sources.length, cleared, complete, allSources, historical, strong, lead, provisional, missing, missingLabel, score};
}
function forgeDue(name){
  const row=forgeEvidence(name);
  return row.manual!=='taken' && !row.found && forgeEnabledSources().some(source=>!forgeScreened(row.checks[source]));
}

function forgeViewRows() {
  forgeRefreshWom();
  const view = $('forgeView').value;
  let rows = (view === 'saved' ? [...forgeState.saved.keys()] : forgeState.names).map(name => forgeEvidence(name));
  if (view === 'leads') rows = rows.filter(row => row.lead || row.provisional);
  if (view !== 'saved') {
    if ($('forgeHideFound').checked) rows = rows.filter(row => !row.found && row.manual !== 'taken');
    if ($('forgeHideWom').checked) rows = rows.filter(row => row.wom.level < 2);
  }
  const sort = $('forgeSort').value;
  if (sort === 'evidence') rows.sort((a, b) => a.score - b.score || a.wom.level - b.wom.level || b.checked - a.checked);
  if (sort === 'az') rows.sort((a, b) => a.name.localeCompare(b.name));
  return rows;
}

function forgePresentation(row) {
  const {name, checks, wom, manual, matched, checked, total, cleared} = row;
  if (manual === 'taken') return {status: 'Unavailable · retry later', tone: 'match'};
  if (matched) return {status: 'Player match', tone: 'match'};
  if (manual === 'available') return {status: 'Verified by you', tone: 'lead'};
  if (wom.level >= 3) return {status: 'Possible hold / owner', tone: 'match'};
  if (row.lead && wom.joined) return {status: 'Previously claimed · verify', tone: ''};
  if (wom.joined) return {status: 'Previously claimed', tone: ''};
  if (row.strong) return {status: 'Promising release', tone: 'lead'};
  if (row.lead && wom.level===2) return {status: 'May be reserved · verify', tone: ''};
  if (row.lead && row.historical) return {status: 'Old record · verify', tone: ''};
  if (row.lead) return {status: 'Promising name', tone: 'lead'};
  if (row.provisional) {
    const source=row.missing[0], paused=(forgeState.cooldowns.get(forgeSources[source].group)||0)>Date.now()||forgeState.run?.paused?.has(forgeSources[source].group);
    const active=forgeState.run?.active;
    const pending=active?.name===name&&active.source===source?(active.waiting?'waiting':'checking'):paused?'paused':forgeState.run?.queued.has(name)?'pending':row.checks[source]==='error'?'retry':'not checked';
    return {status:'Possible name',detail:'3 of 4 checks found no match. '+row.missingLabel+': '+pending+'. Verify in-game.',tone:'provisional'};
  }
  if (row.complete && !row.allSources) return {status: 'Incomplete · '+row.missingLabel+' not checked', tone: 'retry'};
  const active = forgeState.run?.active;
  if (active?.name === name) return {
    status: (active.waiting ? 'Waiting for ' : 'Checking ') + forgeSources[active.source].short,
    tone: 'active'
  };
  const progress = checked + '/' + total + ' checked';
  if (forgeEnabledSources().some(source => checks[source] === 'error')) {
    return {status: checked ? progress + ' · retry' : 'Check failed', tone: 'retry'};
  }
  if (checked) return {status: forgeState.run?.queued.has(name)?progress+' · queued':'Incomplete · '+row.missingLabel, tone: forgeState.run?.queued.has(name)?'':'retry'};
  return {status: forgeState.run?.queued.has(name) ? 'Queued' : 'Unchecked', tone: ''};
}

function forgeCard(row) {
  const {name} = row;
  const saved = forgeState.saved.has(name), encoded = encodeURIComponent(name);
  const savedView = $('forgeView').value === 'saved';
  const {status, tone, detail} = forgePresentation(row);
  const saveLabel = (saved ? 'Remove ' : 'Save ') + esc(name) + (saved ? ' from saved names' : ' to saved names');
  const detailLabel = 'View ' + esc(name) + ' details';
  return '<article class="forge-tile" data-tone="' + tone + '" data-saved="' + saved + '">' +
    '<button type="button" class="forge-tile-open" data-forge-action="' + (savedView?'details':'save') + '" data-name="' + encoded +
    '" ' + (savedView?'aria-haspopup="dialog"':'aria-pressed="'+saved+'"') + ' title="' + (savedView?detailLabel:saveLabel) + (detail?' · '+esc(detail):'') +
    '" aria-label="' + (savedView?detailLabel:saveLabel) + '. ' + esc(detail||status) + '">' +
    '<span class="forge-tile-name' + (name.length >= 9 ? ' long' : '') + '">' + esc(name) + '</span>' +
    '<span class="forge-tile-status">' + status + '</span>' +
    (!savedView?'<span class="forge-tile-star" aria-hidden="true">'+(saved?'★':'☆')+'</span>':'')+'</button>' +
    (savedView?'<button type="button" class="forge-tile-save" data-forge-action="save" data-name="'+encoded+'" aria-pressed="true" title="'+saveLabel+'" aria-label="'+saveLabel+'">★</button>':
    '<button type="button" class="forge-tile-info" data-forge-action="details" data-name="'+encoded+'" aria-haspopup="dialog" title="'+detailLabel+'" aria-label="'+detailLabel+'"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01" stroke-linecap="round"/></svg></button>')+'</article>';
}

function renderForgeDetail() {
  const name = forgeState.detailName;
  if (!name) return;
  const row = forgeEvidence(name);
  const {status, tone, detail} = forgePresentation(row);
  const labels = {unchecked: 'Unchecked / expired', checking: 'Checking…', error: 'Check failed', found: 'Listed', absent: 'No public match', historical:'Older record'};
  const sourceNames = {osrs: 'OSRS HiScores', rs: 'RuneScape HiScores', profile: 'Jagex Player Data', wom: 'OSRS player tracker (Wise Old Man)'};
  const sources = Object.keys(forgeSources).filter(source => source !== 'rs' || $('forgeCheckRs').checked || row.checks.rs !== 'unchecked');
  $('forgeDetailName').textContent = name;
  $('forgeDetailVerdict').textContent = detail ? status+' · '+detail : status;
  $('forgeDetailVerdict').dataset.tone = tone;
  $('forgeDetailEvidence').innerHTML = sources.map(source => {
    const result = row.checks[source];
    let label = labels[result];
    const group=forgeSources[source].group, paused=(forgeState.cooldowns.get(group)||0)>Date.now()||forgeState.run?.paused?.has(group);
    if(paused&&!forgeScreened(result))label='Temporarily paused';
    if (source === 'profile' && result === 'found') label = 'Profile found';
    if (source === 'profile' && result === 'absent') label = 'No visible profile';
    if (source === 'wom' && result === 'found') label = 'Tracked player';
    if (source === 'wom' && result === 'absent') label = 'No player record';
    return '<div data-result="' + result + '"><dt>' + sourceNames[source] + '</dt><dd>' + label + '</dd></div>';
  }).join('');
  $('forgeDetailHistory').textContent = row.wom.label;
  $('forgeDetailVerify').hidden = false;
  const prior=forgeState.saved.get(name);
  $('forgeDetailManualAge').textContent=prior?.manual&&Number.isFinite(prior.at)?'Last in-game result: '+(prior.manual==='taken'?'Unavailable':'Available')+' · '+new Date(prior.at).toLocaleString()+(row.manual?'':' · due for verification'):'';
  const saved = forgeState.saved.has(name);
  $('forgeDetailSave').textContent = saved ? 'Remove from saved' : 'Save name';
  $('forgeDetailManualField').hidden = false;
  $('forgeDetailManual').value = row.manual || '';
  const run = forgeState.run, checkingThisName = run?.singleName === name;
  $('forgeDetailCheck').disabled = forgeState.generating || Boolean(run && !checkingThisName);
  $('forgeDetailCheck').textContent = checkingThisName ? 'Stop check' : run ? 'Batch checking…' : 'Check name';
}

function forgeBatchActions(view,rows){
  const {batchScanned,generating,run,names}=forgeState;
  const incomplete=rows.some(row=>!row.found&&!row.complete&&row.manual!=='taken');
  const saved=view==='saved';
  return {
    primary:!batchScanned&&names.length?'Scan':'Next batch',
    primaryDisabled:generating||Boolean(run),
    secondary:run?'Stop checks':saved?'Check saved':'Retry incomplete',
    secondaryVisible:Boolean(run)||saved||(batchScanned&&incomplete),
    secondaryDisabled:generating||(!run&&(!rows.length||(!saved&&!incomplete)))
  };
}
function forgeScanBatch(){
  if(forgeState.generating||forgeState.run||!forgeState.names.length)return;
  forgeState.batchScanned=true;
  $('forgeView').value='batch';
  forgeSavePrefs();
  return forgeRunChecks([...forgeState.names]);
}
function forgePrimaryAction(){
  if(forgeState.generating||forgeState.run)return;
  if(!forgeState.batchScanned&&forgeState.names.length)return forgeScanBatch();
  forgeScheduleGeneration(0,true);forgeSavePrefs();
}
function renderForge() {
  const view = $('forgeView');
  if (!view) return;
  const host = $('forgeResults'), active = host.contains(document.activeElement) ? document.activeElement.dataset : null;
  const rows = forgeViewRows(), batch = forgeState.names.map(name => forgeEvidence(name));
  const hideWom = $('forgeHideWom').checked;
  const candidates=batch.filter(row=>(row.lead||row.provisional)&&(!hideWom||row.wom.level<2));
  const leads=candidates.length, promising=candidates.filter(row=>row.lead).length, partial=candidates.filter(row=>row.provisional).length;
  const screened = batch.filter(row => row.found || row.complete).length;
  const due=[...forgeState.saved.keys()].filter(forgeDue).length;
  $('forgeRecheckDue').disabled=forgeState.generating||Boolean(forgeState.run)||!due;
  $('forgeRecheckDue').textContent='Recheck due ('+due+')';
  const total = view.value === 'saved' ? forgeState.saved.size : view.value === 'leads' ? leads : batch.length;
  const shown = rows.length === total ? rows.length + (rows.length === 1 ? ' name' : ' names') : rows.length + ' of ' + total + ' shown';
  $('forgeBatchCount').textContent = batch.length;
  $('forgeLeadCount').textContent = leads;
  $('forgeSavedCount').textContent = forgeState.saved.size;
  for (const button of document.querySelectorAll('[data-forge-view]')) {
    button.setAttribute('aria-pressed', String(button.dataset.forgeView === view.value));
  }
  $('forgeResultSummary').textContent = shown + (view.value === 'batch' && screened ? ' · ' + screened + ' screened' : '') + (view.value!=='saved' && leads ? ' · '+promising+' screened candidates'+(partial?' · '+partial+' partial':'') : '');
  const message = forgeState.progress || forgeState.message;
  if ($('forgeStatus').textContent !== message) $('forgeStatus').textContent = message;
  const actions=forgeBatchActions(view.value,rows);
  $('checkAll').hidden=!actions.secondaryVisible;
  $('checkAll').disabled=actions.secondaryDisabled;
  $('checkAll').textContent=actions.secondary;
  $('forgeNextBatch').disabled=actions.primaryDisabled;
  $('forgeNextBatch').textContent=actions.primary;
  $('forgeNextBatch').title=actions.primary==='Scan'?'Scan the current batch for player matches':'Generate and scan a fresh batch using your current options';
  $('forgeSaveHint').textContent = view.value==='saved' ? 'Tap a name for details and an individual check. Tap its star to remove it.' : 'Tap any name to save or unsave it. Use the info icon for details.';
  $('forgeCopyList').disabled = !rows.length;

  const leadEmpty = forgeState.run ? 'Candidates will appear as checks finish.' : batch.length && screened === batch.length ?
    'No names in this batch passed the checks.' : 'Check your batch to find names to verify.';
  const empty = forgeState.generating && view.value!=='saved' ? 'Updating names for your selected options…' : view.value === 'saved' ? 'Tap names in a generated batch to build your saved list. They stay here when you generate again.' :
    view.value === 'leads' ? leadEmpty : 'No names to show with these settings.';
  host.innerHTML = rows.map(forgeCard).join('') || '<p class="forge-empty">' + empty + '</p>';
  if (active?.name && active?.forgeAction) {
    [...host.querySelectorAll('[data-forge-action]')].find(element => element.dataset.name === active.name &&
      element.dataset.forgeAction === active.forgeAction)?.focus({preventScroll: true});
  }
  renderForgeDetail();

}

function forgeCancel() {
  if (!forgeState.run) return;
  forgeState.run.controller.abort();
  forgeState.run = null;
  forgeState.progress = '';
}

let forgeGenerateTimer=0;
let forgeGenerationController=null;
function forgeStartBatch() {
  clearTimeout(forgeGenerateTimer);forgeGenerateTimer=0;
  forgeGenerationController?.abort();forgeGenerationController=null;
  forgeState.generating=false;
  forgeCancel();
  forgeState.names = [];
  forgeState.batchScanned=false;
  $('forgeView').value = 'batch';
  return ++forgeState.action;
}

let forgeWordsRequest;

function loadForgeWords() {
  if (!forgeWordsRequest) {
    forgeWordsRequest = fetch('./english-words.txt', {cache: 'no-store'}).then(async response => {
      if (!response.ok) throw new Error('Word list unavailable');
      const words = (await response.text()).split(/\r?\n/).filter(word => /^[a-z]{1,12}$/.test(word));
      if (new Set(words.map(word => word.length)).size !== 12) throw new Error('Word list incomplete');
      return words;
    }).catch(() => {
      forgeWordsRequest = undefined;
      throw new Error('The Forge word list could not be loaded. Reload the app and try again.');
    });
  }
  return forgeWordsRequest;
}

async function loadForgeOnlineWords(length,signal) {
  const response = await fetch('/api/forge/words?length=' + length, {cache: 'no-store',signal});
  if (!response.ok) throw new Error('Online lookup unavailable');
  const data = await response.json();
  if (!Array.isArray(data.words)) throw new Error('Invalid online word list');
  return data;
}

async function forgeGenerate(restoreView=false,forceScan=false,exclude=new Set()) {
  const previousView=$('forgeView').value;
  const action = forgeStartBatch(), settings = forgeSettings();
  if(restoreView)$('forgeView').value=previousView;
  const controller=new AbortController();forgeGenerationController=controller;
  forgeState.generating=true;
  const english = settings.style === 'dictionary';
  const wordSource = $('forgeWordSource').value;
  const useOnline = english && wordSource !== 'local';
  const useBuiltIn = english && wordSource !== 'online';
  const notices = [];
  forgeState.message = useBuiltIn ? 'Loading the English word list…' : 'Updating names…';
  renderForge();
  try {
    let source = [];
    if (useBuiltIn) {
      try {
        source = await loadForgeWords();
      } catch (error) {
        if (!useOnline) throw error;
        notices.push('The built-in word list could not be loaded.');
      }
    }
    if (action !== forgeState.action) return;
    forgeRefreshWom();
    if (settings.style === 'wom') {
      source = [...forgeState.wom.keys()].filter(name => {const w=forgeWom(name);return name.length===settings.length&&w.left&&w.age>=35;});
    }
    const hideFound = $('forgeHideFound').checked, hideWom = $('forgeHideWom').checked, fresh = $('forgeFresh').checked;
    const sourceKeys = Object.keys(forgeSources);
    const skip = name => exclude.has(name) || forgeState.saved.has(name) || (fresh && Date.now()-(forgeState.history.get(name)||0)<forgeSeenTTL) ||
      (hideFound && (sourceKeys.some(source => forgeCheck(name, source) === 'found') || forgeManual(name) === 'taken')) ||
      (hideWom && forgeWom(name).level >= 2);
    let result;
    if(settings.style==='wom'){
      const older=source.filter(name=>forgeWom(name).level===1), possible=source.filter(name=>forgeWom(name).level===2);
      result=forgeGenerator.search(settings,older,skip);
      if(!result.error&&result.names.length<settings.amount){const more=forgeGenerator.search({...settings,amount:settings.amount-result.names.length},possible,skip);result.names.push(...more.names);result.exhausted=more.exhausted;}
    }else result=forgeGenerator.search(settings, source, skip);
    let onlineAdded = 0;
    if (useOnline && !result.error && result.names.length < settings.amount) {
      forgeState.message = 'Looking up ' + settings.length + '-letter English words online…';
      renderForge();
      try {
        const {words, partial} = await loadForgeOnlineWords(settings.length,controller.signal);
        if (action !== forgeState.action) return;
        const builtIn = new Set(result.names);
        const more = forgeGenerator.search({...settings, amount: settings.amount - result.names.length},
          words, name => builtIn.has(name) || skip(name));
        result.names.push(...more.names);
        result.exhausted = more.exhausted;
        onlineAdded = more.names.length;
        if (partial) notices.push('One online word source was unavailable.');
      } catch {
        if (action !== forgeState.action) return;
        notices.push(wordSource === 'online' ?
          'Online word sources are unavailable. Select Built-in only to work offline.' :
          'Online word sources are unavailable.');
      }
    }
    if(action!==forgeState.action)return;
    forgeState.names = result.names;
    forgeState.generating=false;
    for (const name of result.names) {
      forgeState.history.delete(name);
      forgeState.history.set(name,Date.now());
    }
    forgeStore(forgeHistoryKey, forgeState.history, 3000);
    const count = result.names.length;
    const resultLabel = english ? settings.length + '-letter English words' : settings.length + '-character names';
    forgeState.message = result.error || (count ? '' : 'No new ' + resultLabel + ' matched.');
    if (!result.error && settings.style === 'wom' && !source.length) {
      forgeState.message = 'The downloaded name history has no names of this length changed away at least 35 days ago. Expand the Previous Names cache range.';
    } else if (!result.error && count < settings.amount) {
      if (count) forgeState.message = count + ' of ' + settings.amount + ' ' + (english ? resultLabel : 'names') + ' generated.';
      if (!notices.length) forgeState.message += result.exhausted ? ' No further matches in this set.' : ' Try broadening your filters.';
      if ($('forgeFresh').checked) forgeState.message += ' Turn off Skip recent names to reuse recent results.';
    }
    const onlineSummary = onlineAdded ? onlineAdded + (onlineAdded === 1 ? ' word added from online.' : ' words added from online.') : '';
    forgeState.message = [forgeState.message, onlineSummary, ...notices].filter(Boolean).join(' ');
    renderForge();
    if (count && (forceScan || $('forgeAutoCheck').checked) && $('forge').classList.contains('active') && $('forgeView').value!=='saved') await forgeScanBatch();
  } catch (error) {
    if (action !== forgeState.action) return;
    forgeState.generating=false;
    forgeState.message = error.message;
    renderForge();
  } finally {
    if(forgeGenerationController===controller)forgeGenerationController=null;
  }
}

function forgeImport() {
  forgeStartBatch();
  const length = Number($('forgeLength').value);
  const input = $('forgeImport').value.split(/[\n,]+/).map(forgeGenerator.nameKey).filter(Boolean);
  const matching = input.filter(name => name.length === length && forgeGenerator.validName(name));
  const unique = [...new Set(matching)];
  forgeState.names = unique.slice(0, 100);
  forgeState.message = forgeState.names.length + ' ' + length + '-character names loaded.';
  if (input.length > matching.length) forgeState.message += ' Skipped ' + (input.length - matching.length) + ' invalid or wrong-length entries.';
  if (unique.length > 100) forgeState.message += ' The first 100 unique names were loaded.';
  renderForge();
  if ($('forgeAutoCheck').checked) void forgeScanBatch();
}

async function forgeRunChecks(names, recheck = false) {
  if (forgeState.run || forgeState.generating) return;
  const sources = forgeEnabledSources();
  const matched = new Set(recheck ? [] : names.filter(name => forgeEvidence(name, sources).found));
  let targets = names.flatMap(name => sources.flatMap(source =>
    !matched.has(name) && (recheck || !forgeScreened(forgeCheck(name, source))) ? [{name, source}] : []));
  if (!targets.length) {
    if (names.length) forgeState.message = 'The shown names already have recent results. Open a name’s details to check it again.';
    renderForge();
    return;
  }
  const run = {controller: new AbortController(), active: null, queued: new Set(), singleName: recheck ? names[0] : null, paused:new Map()};
  forgeState.run = run;
  const failures = new Map(), paused = run.paused;
  let completed = 0, errors = 0;
  try {
    for (const source of sources) {
      const {label, group} = forgeSources[source];
      const cooldown = (forgeState.cooldowns.get(group) || 0) - Date.now();
      if (cooldown > 0 && !paused.has(group)) paused.set(group, label + ' paused. Retry in about ' + (cooldown>=3600000?Math.ceil(cooldown/3600000)+' hours':cooldown>=60000?Math.ceil(cooldown/60000)+' minutes':Math.ceil(cooldown/1000)+' seconds') + '.');
    }
    while (targets.length && !run.controller.signal.aborted) {
      targets = targets.filter(({name, source}) => !matched.has(name) && !paused.has(forgeSources[source].group));
      if (!targets.length) break;
      const now = Date.now();
      const nextRequest = Math.max(now, forgeState.lastRequest + 500);
      const nextWomRequest = forgeState.lastWomRequest + forgeSources.wom.delay;
      // Give WOM a turn as soon as its interval permits; fill the gaps with other lookups.
      const womReady=nextRequest>=nextWomRequest?targets.findIndex(target=>target.source==='wom'):-1;
      const ready=womReady>=0?womReady:targets.findIndex(target=>target.source!=='wom');
      const [target] = targets.splice(Math.max(0, ready), 1);
      const {name, source} = target;
      const {label, group} = forgeSources[source];
      const wait = Math.max(nextRequest, source === 'wom' ? nextWomRequest : 0) - now;
      run.queued = new Set(targets.map(entry => entry.name));
      run.active = {...target, waiting: wait >= 1000};
      forgeState.progress = (wait >= 1000 ? 'Waiting for ' : 'Checking ') + label + ' · ' + name +
        ' · ' + completed + ' requests completed';
      renderForge();
      if (wait) await new Promise(resolve => setTimeout(resolve, wait));
      if (run.controller.signal.aborted) break;

      if (run.active.waiting) {
        run.active.waiting = false;
        forgeState.progress = 'Checking ' + label + ' · ' + name + ' · ' + completed + ' requests completed';
        renderForge();
      }
      const key = forgeCheckKey(name, source);
      const isProfile = group !== 'hiscores';
      const query = new URLSearchParams(isProfile ? {name, source} : {name, game: source});
      const endpoint = isProfile ? '/api/forge/profile?' : '/api/hiscore?';
      forgeState.lastRequest = Date.now();
      if (source === 'wom') forgeState.lastWomRequest = forgeState.lastRequest;
      try {
        const response = await fetch(endpoint + query, {cache: 'no-store', signal: run.controller.signal});
        const data = await response.json().catch(() => null);
        if (run.controller.signal.aborted) break;
        if (response.status === 429 || data?.upstreamStatus === 429 || Number.isFinite(data?.retryAfterMs)) {
          const waitMs = Math.max(1000, data?.retryAfterMs || 60000);
          forgeState.cooldowns.set(group, Date.now() + waitMs);
          const note = data?.error || label + ' is rate-limiting requests.';
          paused.set(group, note + ' Retry in about ' + (waitMs>=3600000?Math.ceil(waitMs/3600000)+' hours':waitMs>=60000?Math.ceil(waitMs/60000)+' minutes':Math.ceil(waitMs/1000)+' seconds') + '.');
        }
        if (!response.ok || typeof data?.found !== 'boolean') throw new Error('Invalid player lookup response');
        forgeState.checks.delete(key);
        const historical=source==='wom'&&data.found&&data.historical===true;
        forgeState.checks.set(key, {state: historical?'historical':data.found?'found':'absent', at: Date.now(),...(source==='wom'?{womVersion:1}: {})});
        if(completed%10===0)forgeStore(forgeCacheKey,new Map([...forgeState.checks].filter(([,v])=>v.state!=='error')),5000);
        failures.delete(group);
        if (data.found&&!historical) matched.add(name);
      } catch {
        if (run.controller.signal.aborted) break;
        const previous = forgeState.checks.get(key);
        if (!forgeScreened(previous?.state) || Date.now() - previous.at > forgeCheckTTL(previous.state)) {
          forgeState.checks.set(key, {state: 'error', at: Date.now()});
        }
        errors++;
        const consecutive = (failures.get(group) || 0) + 1;
        failures.set(group, consecutive);
        if (consecutive >= 3 && !paused.has(group)) {
          const retry=60000;forgeState.cooldowns.set(group,Date.now()+retry);
          paused.set(group, label + ' paused after repeated failures. Retry in 60s.');
        }
      }
      completed++;
      run.active = null;
    }
  } finally {
    const savedChecks = new Map([...forgeState.checks].filter(([, entry]) => entry.state !== 'error'));
    forgeStore(forgeCacheKey, savedChecks, 5000);
    while (forgeState.checks.size > 5100) forgeState.checks.delete(forgeState.checks.keys().next().value);
    if (forgeState.run === run) {
      forgeState.run = null;
      forgeState.progress = '';
      const count = completed + ' lookup requests completed' + (errors ? ' · ' + errors + ' failed' : '') + '.';
      const remaining=names.filter(name=>{const row=forgeEvidence(name,sources);return !row.found&&!row.complete}).length;
      forgeState.message = [count,remaining?remaining+' names still have incomplete checks. Use Retry incomplete when the source is ready.':'', ...paused.values()].filter(Boolean).join(' ');
      if (recheck && forgeState.detailName === names[0] && paused.size) {
        $('forgeDetailFeedback').textContent = [...paused.values()].join(' ');
      }
      renderForge();
    }
  }
}

async function forgeCopy(text, fromDetail = false) {
  let message;
  try {
    await navigator.clipboard.writeText(text);
    message = text.includes('\n') ? 'Copied the names shown.' : 'Copied ' + text + '.';
  } catch {
    message = 'Clipboard unavailable.';
  }
  if (fromDetail) $('forgeDetailFeedback').textContent = message;
  else forgeState.message = message;
  renderForge();
}

function forgeToggleSaved(name) {
  if(!name)return;
  const removing=forgeState.saved.has(name);
  if(!removing&&forgeState.saved.size>=1000){$('forgeSaveFeedback').textContent='Saved list is full (1,000 names). Remove a name before adding another.';return;}
  if(removing)forgeState.saved.delete(name);
  else forgeState.saved.set(name, {manual: '', at: Date.now()});
  forgeStore(forgeSavedKey, forgeState.saved, 1000);
  $('forgeSaveFeedback').textContent=(removing?'Removed ':'Saved ')+name+' · '+forgeState.saved.size+' saved';
  renderForge();
}

function forgeStopChecks() {
  if (forgeState.run?.singleName === forgeState.detailName) $('forgeDetailFeedback').textContent = 'Check stopped.';
  forgeCancel();
  forgeState.message = 'Checks stopped. Completed results are saved.';
  renderForge();
}

function forgeSyncStyle() {
  const style = $('style').value;
  $('forgePatternField').classList.toggle('hidden', style !== 'pattern');
  $('forgeSeedField').classList.toggle('hidden', style !== 'seed');
  $('forgeWordSourceField').classList.toggle('hidden', style !== 'dictionary');
}

// Invalidate the old batch as soon as a setting changes; typing is debounced.
function forgeScheduleGeneration(delay=0,forceScan=false){
  const exclude=new Set(forceScan?forgeState.names:[]);
  forgeStartBatch();
  forgeState.generating=true;
  forgeState.message='Updating names…';
  renderForge();
  forgeGenerateTimer=setTimeout(()=>{forgeGenerateTimer=0;void forgeGenerate(false,forceScan,exclude)},delay);
}
const forgeGenerationFields=new Set(['forgeLength','style','amount','forgeWordSource','forgePattern','forgeSeed','forgeStarts','forgeEnds','forgeInclude','forgeAvoid','forgeAlphabet','forgeRule','forgeNumbers','forgeSpaces','forgeFresh','forgeAutoCheck','forgeCheckRs','forgeHideFound','forgeHideWom']);
const forgeTextFields=new Set(['forgePattern','forgeSeed','forgeStarts','forgeEnds','forgeInclude','forgeAvoid','forgeAlphabet']);
function forgeSavePrefs(){
  const prefs={};
  for(const id of [...forgeGenerationFields,'forgeSort','forgeView']){
    const el=$(id);if(el)prefs[id]=el.type==='checkbox'?el.checked:el.value;
  }
  try{localStorage.setItem(forgePrefsKey,JSON.stringify(prefs))}catch{}
}
function forgeRestorePrefs(){
  let prefs;try{prefs=JSON.parse(localStorage.getItem(forgePrefsKey)||'{}')}catch{return}
  if(!prefs||typeof prefs!=='object'||Array.isArray(prefs))return;
  for(const id of [...forgeGenerationFields,'forgeSort','forgeView']){
    const el=$(id),val=prefs[id];if(!el)continue;
    if(el.type==='checkbox'){if(typeof val==='boolean')el.checked=val;continue}
    if(typeof val!=='string')continue;
    if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===val))continue;
    if(id==='forgeView'&&!['batch','leads','saved'].includes(val))continue;
    el.value=el.maxLength>0?val.slice(0,el.maxLength):val;
  }
}
$('forgeFilters').onsubmit=event=>{
  event.preventDefault();
  if(forgeGenerateTimer){clearTimeout(forgeGenerateTimer);forgeGenerateTimer=0;void forgeGenerate();}
};
$('forgeFilters').addEventListener('input',event=>{
  if(forgeTextFields.has(event.target.id)&&!event.isComposing){forgeScheduleGeneration(450);forgeSavePrefs();}
});
$('forgeFilters').addEventListener('compositionend',event=>{
  if(forgeTextFields.has(event.target.id)){forgeScheduleGeneration(450);forgeSavePrefs();}
});
$('forgeFilters').addEventListener('change',event=>{
  if(!forgeGenerationFields.has(event.target.id)||forgeTextFields.has(event.target.id))return;
  if(event.target.id==='style')forgeSyncStyle();
  forgeScheduleGeneration();forgeSavePrefs();
});
$('forgeNextBatch').onclick=forgePrimaryAction;
$('forgeLoadNames').onclick = ()=>{forgeImport();forgeSavePrefs()};
$('checkAll').onclick = () => {
  if (forgeState.run) forgeStopChecks();
  else if($('forgeView').value==='saved')void forgeRunChecks(forgeViewRows().map(row => row.name));
  else if(!forgeState.batchScanned)void forgeScanBatch();
  else void forgeRunChecks(forgeViewRows().filter(row=>!row.found&&!row.complete&&row.manual!=='taken').map(row=>row.name));
};
$('forgeRecheckDue').onclick=()=>{forgeRefreshWom();$('forgeView').value='saved';forgeSavePrefs();const names=[...forgeState.saved.keys()].filter(forgeDue).slice(0,100);renderForge();void forgeRunChecks(names);};
$('clearChecks').onclick = () => {
  forgeCancel();
  forgeState.checks.clear();
  forgeState.batchScanned=false;
  forgeStore(forgeCacheKey, forgeState.checks, 5000);
  forgeState.message = 'Lookup results cleared.';
  renderForge();
};
$('forgeForget').onclick = () => {
  forgeState.history.clear();
  forgeStore(forgeHistoryKey, forgeState.history, 3000);
  forgeState.message = 'Generation history cleared.';
  renderForge();
};
$('forgeCopyList').onclick = () => forgeCopy(forgeViewRows().map(row => row.name).join('\n'));
$('forgeSort').onchange=()=>{forgeSavePrefs();renderForge()};

for (const button of document.querySelectorAll('[data-forge-view]')) {
  button.onclick = () => {
    $('forgeView').value = button.dataset.forgeView;
    forgeSavePrefs();
    $('forgeResults').scrollTop = 0;
    renderForge();
  };
}

document.querySelectorAll('[data-forge-preset]').forEach(button => {
  button.onclick = () => {
    const preset = button.dataset.forgePreset;
    $('style').value = preset === 'mixed' ? 'random' : preset;
    $('forgeRule').value = preset === 'mixed' ? 'mixed' : 'any';
    $('forgeNumbers').checked = preset === 'mixed';
    forgeSyncStyle();
    forgeScheduleGeneration();forgeSavePrefs();
  };
});

$('forgeResults').addEventListener('click', event => {
  const button = event.target.closest('button[data-forge-action]');
  if (!button) return;
  const name = decodeURIComponent(button.dataset.name);
  if (button.dataset.forgeAction === 'save') forgeToggleSaved(name);
  else {
    forgeState.detailName = name;
    $('forgeDetailFeedback').textContent = '';
    renderForgeDetail();
    $('forgeDetailDialog').showModal();
  }
});

function restoreForgeDetailFocus() {
  if (!forgeState.detailName) return;
  const name = encodeURIComponent(forgeState.detailName);
  forgeState.detailName = '';
  const opener = $('forgeResults').querySelector('[data-forge-action="details"][data-name="' + name + '"]') ||
    document.querySelector('[data-forge-view][aria-pressed="true"]');
  opener?.focus({preventScroll: true});
}

function closeForgeDetail() {
  $('forgeDetailDialog').close();
  restoreForgeDetailFocus();
}

$('forgeDetailClose').onclick = closeForgeDetail;
$('forgeDetailDialog').addEventListener('close', restoreForgeDetailFocus);
$('forgeDetailDialog').addEventListener('cancel', event => {
  event.preventDefault();
  closeForgeDetail();
});
$('forgeDetailCheck').onclick = () => {
  if (forgeState.run) forgeStopChecks();
  else {
    $('forgeDetailFeedback').textContent = '';
    void forgeRunChecks([forgeState.detailName], true);
  }
};
$('forgeDetailCopy').onclick = () => forgeCopy(forgeState.detailName, true);
$('forgeDetailSave').onclick = () => forgeToggleSaved(forgeState.detailName);
$('forgeDetailManual').onchange = () => {
  const name = forgeState.detailName;
  const manual=$('forgeDetailManual').value;
  if(!manual&&!forgeState.saved.has(name))return;
  if(!forgeState.saved.has(name)&&forgeState.saved.size>=1000){$('forgeDetailFeedback').textContent='Saved list is full. Remove a saved name first.';renderForgeDetail();return;}
  forgeState.saved.set(name, {manual, at: Date.now()});
  forgeStore(forgeSavedKey, forgeState.saved, 1000);
  renderForge();
};

window.addEventListener('storage',event=>{if(event.key===forgeSavedKey){forgeState.saved=forgeReadMap(forgeSavedKey);renderForge();}});
forgeRestorePrefs();
forgeSyncStyle();
setInterval(()=>{if(!document.hidden&&$('forge').classList.contains('active')&&!forgeState.run&&!forgeState.generating)renderForge()},60000);
// The embedded name tools also load on Previous Names and Watched Names.
 // Start the Forge only when it is first opened, so saved Auto-check does not
 // spend requests or generation history on a hidden batch.
let forgeOpened=false;
function forgeOpenInitial(){
  if(forgeOpened||!$('forge').classList.contains('active'))return;
  forgeOpened=true;void forgeGenerate(true);
}
new MutationObserver(forgeOpenInitial).observe($('forge'),{attributes:true,attributeFilter:['class']});
forgeOpenInitial();
window.addEventListener('forge-wom-cache-ready',()=>{
  if(forgeOpened&&$('forge').classList.contains('active')&&$('style').value==='wom'&&!forgeState.names.length&&!forgeState.generating&&!forgeState.run)void forgeGenerate(true);
});
