const forgeDay = 86400000;
const forgeCacheKey = 'runeNameForge.forgeChecks.v2';
const forgeSavedKey = 'runeNameForge.forgeShortlist.v1';
const forgeHistoryKey = 'runeNameForge.forgeHistory.v1';
const forgeSources = {
  osrs: {label: 'OSRS HiScores', short: 'OSRS', group: 'hiscores'},
  rs: {label: 'RuneScape HiScores', short: 'RS', group: 'hiscores'},
  profile: {label: 'Jagex Player Data', short: 'Jagex', group: 'profile'},
  wom: {label: 'Wise Old Man profiles', short: 'WOM', group: 'wom', delay: 3500}
};
const forgeState = {
  names: [], checks: forgeReadMap(forgeCacheKey), saved: forgeReadMap(forgeSavedKey),
  history: new Set(forgeReadList(forgeHistoryKey)), wom: new Map(), womSource: null, action: 0,
  run: null, lastRequest: 0, lastWomRequest: 0, cooldowns: new Map(),
  progress: '', message: '', detailName: ''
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
  try { localStorage.setItem(key, JSON.stringify([...entries])); } catch {}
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
    const date = Date.parse(record.resolvedAt || record.updatedAt || record.createdAt);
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
  if (!entry) return {label: 'No local WOM history', level: 0};
  if ((entry.joined || 0) >= (entry.left || 0)) return {label: 'WOM: last seen as a new name', level: 3};
  const age = Math.max(0, Math.floor((Date.now() - entry.left) / forgeDay));
  const holdLimit = new Date(entry.left);
  holdLimit.setUTCMonth(holdLimit.getUTCMonth() + 6);
  if (age < 35) return {label: 'WOM: changed ' + age + 'd ago · likely on hold', level: 3};
  if (Date.now() <= +holdLimit) return {label: 'WOM: changed ' + age + 'd ago · possible hold', level: 2};
  return {label: 'WOM: changed away ' + age + 'd ago', level: 1};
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
  const ttl = entry.state === 'found' ? forgeDay : 2 * 60 * 60 * 1000;
  return Date.now() - entry.at <= ttl ? entry.state : 'unchecked';
}

function forgeEvidence(name, sources = forgeEnabledSources()) {
  const checks = Object.fromEntries(Object.keys(forgeSources).map(source => [source, forgeCheck(name, source)]));
  const wom = forgeWom(name), manual = forgeState.saved.get(name)?.manual;
  const matched = Object.keys(checks).find(source => checks[source] === 'found');
  const found = Boolean(matched);
  const checked = sources.filter(source => ['found', 'absent'].includes(checks[source])).length;
  const cleared = !found && checked === sources.length;
  const lead = !found && manual !== 'taken' && (manual === 'available' || (cleared && wom.level < 2));
  const score = found || manual === 'taken' ? 5 : manual === 'available' ? 0 :
    lead ? 1 : wom.level >= 2 ? 4 : sources.some(source => checks[source] === 'absent') ? 2 : 3;
  return {name, checks, wom, manual, found, matched, checked, total: sources.length, cleared, lead, score};
}

function forgeViewRows() {
  forgeRefreshWom();
  const view = $('forgeView').value;
  let rows = (view === 'saved' ? [...forgeState.saved.keys()] : forgeState.names).map(name => forgeEvidence(name));
  if (view === 'leads') rows = rows.filter(row => row.lead);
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
  if (manual === 'taken') return {status: 'Marked unavailable', tone: 'match'};
  if (matched) return {status: 'Player match', tone: 'match'};
  if (manual === 'available') return {status: 'Marked available', tone: 'lead'};
  if (wom.level >= 2) return {status: 'Possible hold', tone: 'match'};
  if (cleared) return {status: 'Verify in-game', tone: 'lead'};
  const active = forgeState.run?.active;
  if (active?.name === name) return {
    status: (active.waiting ? 'Waiting for ' : 'Checking ') + forgeSources[active.source].short,
    tone: 'active'
  };
  const progress = checked + '/' + total + ' checked';
  if (forgeEnabledSources().some(source => checks[source] === 'error')) {
    return {status: checked ? progress + ' · retry' : 'Check failed', tone: 'retry'};
  }
  if (checked) return {status: progress, tone: ''};
  return {status: forgeState.run?.queued.has(name) ? 'Queued' : 'Unchecked', tone: ''};
}

function forgeCard(row) {
  const {name} = row;
  const saved = forgeState.saved.has(name), encoded = encodeURIComponent(name);
  const {status, tone} = forgePresentation(row);
  const saveLabel = (saved ? 'Remove ' : 'Save ') + esc(name) + (saved ? ' from shortlist' : ' to shortlist');
  return '<article class="forge-tile" data-tone="' + tone + '">' +
    '<button type="button" class="forge-tile-open" data-forge-action="details" data-name="' + encoded +
    '" aria-haspopup="dialog" title="View name details" aria-label="View ' + esc(name) + ' details. ' + status + '">' +
    '<span class="forge-tile-name' + (name.length >= 9 ? ' long' : '') + '">' + esc(name) + '</span>' +
    '<span class="forge-tile-status">' + status + '</span></button>' +
    '<button type="button" class="forge-tile-save" data-forge-action="save" data-name="' + encoded +
    '" aria-pressed="' + saved + '" title="' + saveLabel + '" aria-label="' + saveLabel + '">' + (saved ? '★' : '☆') + '</button></article>';
}

function renderForgeDetail() {
  const name = forgeState.detailName;
  if (!name) return;
  const row = forgeEvidence(name);
  const {status, tone} = forgePresentation(row);
  const labels = {unchecked: 'Unchecked', checking: 'Checking…', error: 'Check failed', found: 'Listed', absent: 'Unlisted'};
  const sourceNames = {osrs: 'OSRS HiScores', rs: 'RuneScape HiScores', profile: 'Jagex Player Data', wom: 'Wise Old Man profile'};
  const sources = Object.keys(forgeSources).filter(source => source !== 'rs' || $('forgeCheckRs').checked || row.checks.rs !== 'unchecked');
  $('forgeDetailName').textContent = name;
  $('forgeDetailVerdict').textContent = status;
  $('forgeDetailVerdict').dataset.tone = tone;
  $('forgeDetailEvidence').innerHTML = sources.map(source => {
    const result = row.checks[source];
    let label = labels[result];
    if (source === 'profile' && result === 'found') label = 'Profile found';
    if (source === 'profile' && result === 'absent') label = 'No visible profile';
    if (source === 'wom' && result === 'found') label = 'Tracked player';
    if (source === 'wom' && result === 'absent') label = 'No player record';
    return '<div data-result="' + result + '"><dt>' + sourceNames[source] + '</dt><dd>' + label + '</dd></div>';
  }).join('');
  $('forgeDetailHistory').textContent = row.wom.label;
  $('forgeDetailVerify').hidden = !row.lead;
  const saved = forgeState.saved.has(name);
  $('forgeDetailSave').textContent = saved ? 'Remove from shortlist' : 'Save';
  $('forgeDetailManualField').hidden = !saved;
  $('forgeDetailManual').value = row.manual || '';
  const run = forgeState.run, checkingThisName = run?.singleName === name;
  $('forgeDetailCheck').disabled = Boolean(run && !checkingThisName);
  $('forgeDetailCheck').textContent = checkingThisName ? 'Stop check' : run ? 'Batch checking…' : 'Check name';
}

function renderForge() {
  const view = $('forgeView');
  if (!view) return;
  const host = $('forgeResults'), active = host.contains(document.activeElement) ? document.activeElement.dataset : null;
  const rows = forgeViewRows(), batch = forgeState.names.map(name => forgeEvidence(name));
  const hideWom = $('forgeHideWom').checked;
  const leads = batch.filter(row => row.lead && (!hideWom || row.wom.level < 2)).length;
  const screened = batch.filter(row => row.found || row.cleared).length;
  const total = view.value === 'saved' ? forgeState.saved.size : view.value === 'leads' ? leads : batch.length;
  const shown = rows.length === total ? rows.length + (rows.length === 1 ? ' name' : ' names') : rows.length + ' of ' + total + ' shown';
  $('forgeBatchCount').textContent = batch.length;
  $('forgeLeadCount').textContent = leads;
  $('forgeSavedCount').textContent = forgeState.saved.size;
  for (const button of document.querySelectorAll('[data-forge-view]')) {
    button.setAttribute('aria-pressed', String(button.dataset.forgeView === view.value));
  }
  $('forgeResultSummary').textContent = shown + (view.value === 'batch' && screened ? ' · ' + screened + ' screened' : '');
  const message = forgeState.progress || forgeState.message;
  if ($('forgeStatus').textContent !== message) $('forgeStatus').textContent = message;
  $('checkAll').disabled = !forgeState.run && !rows.length;
  $('checkAll').textContent = forgeState.run ? 'Stop checks' : 'Check shown';
  $('forgeCopyList').disabled = !rows.length;

  const leadEmpty = forgeState.run ? 'Candidates will appear as checks finish.' : batch.length && screened === batch.length ?
    'No names in this batch passed the checks.' : 'Check your batch to find names to verify.';
  const empty = view.value === 'saved' ? 'Save names with the star to build a shortlist.' :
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

function forgeStartBatch() {
  forgeCancel();
  forgeState.names = [];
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

async function loadForgeOnlineWords(length) {
  const response = await fetch('/api/forge/words?length=' + length, {cache: 'no-store'});
  if (!response.ok) throw new Error('Online lookup unavailable');
  const data = await response.json();
  if (!Array.isArray(data.words)) throw new Error('Invalid online word list');
  return data;
}

async function forgeGenerate() {
  const action = forgeStartBatch(), settings = forgeSettings();
  const english = settings.style === 'dictionary';
  const wordSource = $('forgeWordSource').value;
  const useOnline = english && wordSource !== 'local';
  const useBuiltIn = english && wordSource !== 'online';
  const notices = [];
  forgeState.message = useBuiltIn ? 'Loading the English word list…' : '';
  if (useBuiltIn) renderForge();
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
      source = [...forgeState.wom.keys()].filter(name => name.length === settings.length && forgeWom(name).level === 1);
    }
    const hideFound = $('forgeHideFound').checked, hideWom = $('forgeHideWom').checked, fresh = $('forgeFresh').checked;
    const sourceKeys = Object.keys(forgeSources);
    const skip = name => (fresh && forgeState.history.has(name)) ||
      (hideFound && (sourceKeys.some(source => forgeCheck(name, source) === 'found') || forgeState.saved.get(name)?.manual === 'taken')) ||
      (hideWom && forgeWom(name).level >= 2);
    const result = forgeGenerator.search(settings, source, skip);
    let onlineAdded = 0;
    if (useOnline && !result.error && result.names.length < settings.amount) {
      forgeState.message = 'Looking up ' + settings.length + '-letter English words online…';
      renderForge();
      try {
        const {words, partial} = await loadForgeOnlineWords(settings.length);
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
    forgeState.names = result.names;
    for (const name of result.names) {
      forgeState.history.delete(name);
      forgeState.history.add(name);
    }
    forgeStore(forgeHistoryKey, forgeState.history, 50000);
    const count = result.names.length;
    const resultLabel = english ? settings.length + '-letter English words' : settings.length + '-character names';
    forgeState.message = result.error || (count ? '' : 'No new ' + resultLabel + ' matched.');
    if (!result.error && settings.style === 'wom' && !source.length) {
      forgeState.message = 'The local WOM cache has no names of this length last changed away more than six months ago.';
    } else if (!result.error && count < settings.amount) {
      if (count) forgeState.message = count + ' of ' + settings.amount + ' ' + (english ? resultLabel : 'names') + ' generated.';
      if (!notices.length) forgeState.message += result.exhausted ? ' No further matches in this set.' : ' Try broadening your filters.';
      if ($('forgeFresh').checked) forgeState.message += ' Turn off Skip seen names to reuse past results.';
    }
    const onlineSummary = onlineAdded ? onlineAdded + (onlineAdded === 1 ? ' word added from online.' : ' words added from online.') : '';
    forgeState.message = [forgeState.message, onlineSummary, ...notices].filter(Boolean).join(' ');
    renderForge();
    if (count && $('forgeAutoCheck').checked) await forgeRunChecks(result.names);
  } catch (error) {
    if (action !== forgeState.action) return;
    forgeState.message = error.message;
    renderForge();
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
  if ($('forgeAutoCheck').checked) void forgeRunChecks(forgeState.names);
}

async function forgeRunChecks(names, recheck = false) {
  if (forgeState.run) return;
  const sources = forgeEnabledSources();
  const matched = new Set(recheck ? [] : names.filter(name => forgeEvidence(name, sources).found));
  let targets = names.flatMap(name => sources.flatMap(source =>
    !matched.has(name) && (recheck || !['found', 'absent'].includes(forgeCheck(name, source))) ? [{name, source}] : []));
  if (!targets.length) {
    if (names.length) forgeState.message = 'The shown names already have recent results. Click a name to check it again.';
    renderForge();
    return;
  }
  const run = {controller: new AbortController(), active: null, queued: new Set(), singleName: recheck ? names[0] : null};
  forgeState.run = run;
  const failures = new Map(), paused = new Map();
  let completed = 0, errors = 0;
  try {
    for (const source of sources) {
      const {label, group} = forgeSources[source];
      const cooldown = (forgeState.cooldowns.get(group) || 0) - Date.now();
      if (cooldown > 0 && !paused.has(group)) paused.set(group, label + ' paused. Retry in about ' + Math.ceil(cooldown / 1000) + 's.');
    }
    while (targets.length && !run.controller.signal.aborted) {
      targets = targets.filter(({name, source}) => !matched.has(name) && !paused.has(forgeSources[source].group));
      if (!targets.length) break;
      const now = Date.now();
      const nextRequest = Math.max(now, forgeState.lastRequest + 500);
      const nextWomRequest = forgeState.lastWomRequest + forgeSources.wom.delay;
      // Use gaps between WOM requests to check other names.
      const ready = targets.findIndex(target => target.source !== 'wom' || nextRequest >= nextWomRequest);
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
          paused.set(group, note + ' Retry in about ' + Math.ceil(waitMs / 1000) + 's.');
        }
        if (!response.ok || typeof data?.found !== 'boolean') throw new Error('Invalid player lookup response');
        forgeState.checks.delete(key);
        forgeState.checks.set(key, {state: data.found ? 'found' : 'absent', at: Date.now()});
        failures.delete(group);
        if (data.found) matched.add(name);
      } catch {
        if (run.controller.signal.aborted) break;
        const previous = forgeState.checks.get(key);
        if (!['found', 'absent'].includes(previous?.state) || Date.now() - previous.at > (previous.state === 'found' ? forgeDay : 2 * 60 * 60 * 1000)) {
          forgeState.checks.set(key, {state: 'error', at: Date.now()});
        }
        errors++;
        const consecutive = (failures.get(group) || 0) + 1;
        failures.set(group, consecutive);
        if (consecutive >= 3 && !paused.has(group)) paused.set(group, label + ' paused after repeated failures.');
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
      forgeState.message = [count, ...paused.values()].join(' ');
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
  if (forgeState.saved.has(name)) forgeState.saved.delete(name);
  else forgeState.saved.set(name, {manual: '', at: Date.now()});
  forgeStore(forgeSavedKey, forgeState.saved, 1000);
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

$('forgeFilters').onsubmit = event => {
  event.preventDefault();
  void forgeGenerate();
};
$('forgeLoadNames').onclick = forgeImport;
$('checkAll').onclick = () => {
  if (forgeState.run) forgeStopChecks();
  else void forgeRunChecks(forgeViewRows().map(row => row.name));
};
$('clearChecks').onclick = () => {
  forgeCancel();
  forgeState.checks.clear();
  forgeStore(forgeCacheKey, forgeState.checks, 5000);
  forgeState.message = 'Lookup results cleared.';
  renderForge();
};
$('forgeForget').onclick = () => {
  forgeState.history.clear();
  forgeStore(forgeHistoryKey, forgeState.history, 50000);
  forgeState.message = 'Generation history cleared.';
  renderForge();
};
$('forgeCopyList').onclick = () => forgeCopy(forgeViewRows().map(row => row.name).join('\n'));
$('style').onchange = forgeSyncStyle;
$('forgeLength').onchange = () => {
  forgeStartBatch();
  forgeState.message = 'Generate or load names to see ' + $('forgeLength').value + '-character candidates.';
  renderForge();
};
for (const id of ['forgeSort', 'forgeCheckRs', 'forgeAutoCheck', 'forgeHideFound', 'forgeHideWom']) $(id).onchange = renderForge;

for (const button of document.querySelectorAll('[data-forge-view]')) {
  button.onclick = () => {
    $('forgeView').value = button.dataset.forgeView;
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
    void forgeGenerate();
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
  forgeState.saved.set(name, {manual: $('forgeDetailManual').value, at: Date.now()});
  forgeStore(forgeSavedKey, forgeState.saved, 1000);
  renderForge();
};

forgeSyncStyle();
void forgeGenerate();
