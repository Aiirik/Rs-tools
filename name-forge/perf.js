// Large-cache UI optimization layer.
// Loaded after app.js so expensive Previous Names work stays separate from the stable app.
(() => {
  const mobileFilters=document.getElementById('mobileNameFilters');
  if(mobileFilters)mobileFilters.addEventListener('click',()=>{
    const expanded=mobileFilters.getAttribute('aria-expanded')==='true';
    mobileFilters.setAttribute('aria-expanded',String(!expanded));
    mobileFilters.querySelector('[data-filter-action]').textContent=expanded?'Show':'Hide';
  });
  const metaCache = new WeakMap();
  const stableWatchedHistory = watchedHistory;
  const EXACT_SEARCH_KEY = 'runeNameForge.exactSearch.v1';
  const STATUS_KEY = 'runeNameForge.nameStatus.v1';
  const PIN_CONTROLS_KEY = 'runeNameForge.pinTopControls.v1';
  const PAGE_SIZE = 50;

  let renderToken = 0;
  let searchTimer = null;
  let exactMatch = localStorage.getItem(EXACT_SEARCH_KEY) === 'true';
  let pendingRecords = [];
  let currentPage = 1;
  let lastViewSignature = '';

  function meta(record) {
    let value = metaCache.get(record);
    if (value) return value;
    const oldName = cleanName(record.oldName);
    const newName = cleanName(record.newName);
    value = {
      oldName,
      oldLower: oldName.toLowerCase(),
      newName,
      newLower: newName.toLowerCase(),
      time: Date.parse(record.resolvedAt || record.createdAt || record.updatedAt) || 0,
      status: String(record.status || 'approved').toLowerCase(),
    };
    metaCache.set(record, value);
    return value;
  }

  function setSearchBusy(busy, label = 'Searching…') {
    const box = $('filter')?.closest('.search-box');
    if (box) box.classList.toggle('searching', busy);
    if (busy && $('count')) $('count').textContent = label;
  }

  function resultDateHtml(value) {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '<span class="result-date-day">—</span>';
    const day = d.toLocaleDateString(undefined, {year:'numeric', month:'short', day:'numeric'});
    const time = d.toLocaleTimeString(undefined, {hour:'numeric', minute:'2-digit'});
    return '<span class="result-date-day">' + esc(day) + '</span><span class="result-date-time">' + esc(time) + '</span>';
  }

  function updateExactToggle() {
    const button = $('exactMatchToggle');
    if (!button) return;
    button.classList.toggle('active', exactMatch);
    button.setAttribute('aria-checked', exactMatch ? 'true' : 'false');
    button.querySelector('.exact-toggle-state').textContent = exactMatch ? 'On' : 'Off';
  }

  function installExactToggle() {
    const input = $('filter');
    const box = input?.closest('.search-box');
    if (!input || !box || $('exactMatchToggle')) return;
    const row = document.createElement('div');
    row.className = 'search-input-row';
    box.parentNode.insertBefore(row, box);
    row.appendChild(box);
    const button = document.createElement('button');
    button.id = 'exactMatchToggle';
    button.className = 'exact-match-toggle';
    button.type = 'button';
    button.setAttribute('role', 'switch');
    button.innerHTML = '<span class="exact-toggle-copy"><strong>Exact match</strong><small>Only the exact name</small></span><span class="exact-toggle-state"></span>';
    button.onclick = () => {
      exactMatch = !exactMatch;
      localStorage.setItem(EXACT_SEARCH_KEY, String(exactMatch));
      updateExactToggle();
      render();
    };
    row.appendChild(button);
    updateExactToggle();
  }

  function selectedStatus() { return $('nameStatus')?.value || 'approved'; }

  function installStatusFilter() {
    const tools = document.querySelector('.change-tools-row');
    const search = tools?.querySelector('.change-quick-search');
    if (!tools || !search || $('nameStatus')) return;
    const wrap = document.createElement('label');
    wrap.className = 'filter-control change-status-filter';
    wrap.innerHTML = '<span class="filter-title">Status</span><span class="select-wrap"><select id="nameStatus"><option value="approved">Approved</option><option value="pending">Pending</option><option value="any">Any status</option></select></span>';
    tools.insertBefore(wrap, search);
    const saved = localStorage.getItem(STATUS_KEY);
    if (saved === 'pending' || saved === 'any' || saved === 'approved') $('nameStatus').value = saved;
    $('nameStatus').onchange = () => {
      localStorage.setItem(STATUS_KEY, $('nameStatus').value);
      render();
    };
  }

  function installPagination() {
    if ($('resultPagination')) return;
    const results = $('results');
    if (!results) return;
    const pager = document.createElement('nav');
    pager.id = 'resultPagination';
    pager.className = 'result-pagination hidden';
    pager.setAttribute('aria-label', 'Previous name result pages');
    results.insertAdjacentElement('afterend', pager);
  }

  function installStickyControlsContainer() {
    if ($('previousControlsSticky')) return;
    const changes = $('changes');
    const panelHead = changes?.querySelector(':scope > .panel-head');
    if (!changes || !panelHead) return;
    const wrap = document.createElement('div');
    wrap.id = 'previousControlsSticky';
    wrap.className = 'previous-controls-sticky';
    changes.insertBefore(wrap, panelHead);
    const nodes = [
      panelHead,
      $('changeToolsAnchor'),
      changes.querySelector(':scope > .change-tools-row'),
      $('filterShellAnchor'),
      $('mobileNameFilters'),
      changes.querySelector(':scope > .filter-shell'),
      changes.querySelector(':scope > .summary'),
      $('error'),
      $('resultColumnHead'),
    ];
    nodes.forEach((node) => { if (node && node.parentElement === changes) wrap.appendChild(node); });
  }

  function syncPinControlsSetting() {
    const input = $('pinTopControls');
    if (!input) return;
    const sidepanel = $('sidepanelUI')?.checked === true;
    input.disabled = sidepanel;
    const row = input.closest('.settings-row');
    row?.classList.toggle('setting-disabled', sidepanel);
    document.body.classList.toggle('pin-top-controls', input.checked && !sidepanel);
  }

  function installPinControlsSetting() {
    if ($('pinTopControls')) return;
    const section = $('settingsPanel')?.querySelector('.settings-section');
    if (!section) return;
    const row = document.createElement('label');
    row.className = 'settings-row';
    row.innerHTML = '<span><strong>Pin top controls</strong><small>Keep the controls and page buttons fixed while only the active section scrolls. Regular view only.</small></span><span class="switch"><input id="pinTopControls" type="checkbox"><span class="slider"></span></span>';
    section.appendChild(row);
    const input = $('pinTopControls');
    input.checked = localStorage.getItem(PIN_CONTROLS_KEY) === 'true';
    input.onchange = () => {
      localStorage.setItem(PIN_CONTROLS_KEY, String(input.checked));
      syncPinControlsSetting();
    };
    $('sidepanelUI')?.addEventListener('change', () => requestAnimationFrame(syncPinControlsSetting));
    syncPinControlsSetting();
  }

  let pendingRevision=null;
  async function loadPendingCache() {
    try {
      const response = await fetch('/api/pending-cache'+(pendingRevision===null?'':'?revision='+pendingRevision), {cache: 'no-store'});
      if (!response.ok) throw new Error('Pending cache unavailable');
      const data = await response.json();
      if(data.unchanged)return false;
      pendingRevision=data.revision??null;
      pendingRecords = Array.isArray(data.records) ? data.records : [];return true;
    } catch (error) {
      console.warn('Could not load pending WOM cache:', error.message);return false;
    }
  }

  function viewSignature() {
    return [changeMode, selectedStatus(), $('filter')?.value.trim().toLowerCase() || '', exactMatch ? 'exact' : 'contains', $('length')?.value || '', $('months')?.value || '', $('chars')?.value || '', $('sort')?.value || '', $('spaces')?.checked ? 'spaces' : '', $('english')?.checked ? 'english' : '', $('hideCaseOnly')?.checked ? 'hidecase' : '', $('disableFilters')?.checked ? 'disabled' : ''].join('|');
  }

  function pageItems(pageCount) {
    if (pageCount <= 7) return Array.from({length: pageCount}, (_, i) => i + 1);
    let start = Math.max(1, currentPage - 2);
    let end = Math.min(pageCount, start + 4);
    start = Math.max(1, end - 4);
    const pages = [];
    if (start > 1) pages.push(1);
    if (start > 2) pages.push('…');
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < pageCount - 1) pages.push('…');
    if (end < pageCount) pages.push(pageCount);
    return pages;
  }

  function renderPagination(total) {
    const pager = $('resultPagination');
    if (!pager) return;
    const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
    currentPage = Math.min(Math.max(1, currentPage), pageCount);
    if (total <= PAGE_SIZE) { pager.classList.add('hidden'); pager.innerHTML = ''; return; }
    pager.classList.remove('hidden');
    const items = pageItems(pageCount);
    pager.innerHTML = '<button class="page-arrow" data-page="' + (currentPage - 1) + '" ' + (currentPage === 1 ? 'disabled' : '') + ' aria-label="Previous page">‹</button>' + '<div class="page-numbers">' + items.map((item) => item === '…' ? '<span class="page-ellipsis">…</span>' : '<button class="page-number ' + (item === currentPage ? 'active' : '') + '" data-page="' + item + '">' + item + '</button>').join('') + '</div>' + '<span class="page-summary">Page ' + currentPage + ' of ' + pageCount + '</span>' + '<button class="page-arrow" data-page="' + (currentPage + 1) + '" ' + (currentPage === pageCount ? 'disabled' : '') + ' aria-label="Next page">›</button>';
    pager.querySelectorAll('[data-page]').forEach((button) => button.onclick = () => {
      const page = Number(button.dataset.page);
      if (!Number.isFinite(page) || page < 1 || page > pageCount || page === currentPage) return;
      currentPage = page;
      render();
      const results = $('results');
      if (results) results.scrollTop = 0;
    });
  }

  function historyPanelHtml(history) {
    const rows = history.slice().reverse().map((r, i) => {
      const stamp = r.resolvedAt || r.createdAt || r.updatedAt;
      return '<div class="result-history-line"><span class="result-history-dot"></span><div><strong>' + esc(cleanName(r.oldName)) + ' → ' + esc(cleanName(r.newName)) + '</strong><small>' + fmtDateTime(stamp) + (i === 0 ? ' · selected change' : '') + '</small></div></div>';
    }).join('');
    return '<div class="result-history-head"><div><strong>Name-change history</strong><span>' + history.length + ' WOM change' + (history.length === 1 ? '' : 's') + ' found in this chain</span></div><button type="button" aria-label="Close">×</button></div>' + rows + '<small class="result-history-note">Based on approved WOM records currently stored in your local cache. Older changes may be missing.</small>';
  }

  function renderPreviousNamesNow(token) {
    if (token !== renderToken) return;
    const signature = viewSignature();
    if (signature !== lastViewSignature) { currentPage = 1; lastViewSignature = signature; }
    const q = $('filter').value.trim().toLowerCase();
    const filtersDisabled = changeMode === 'recent' && $('disableFilters').checked;
    const mode = $('chars').value, spaces = $('spaces').checked, hideCaseOnly = $('hideCaseOnly').checked, englishOnly = $('english').checked;
    const wantedLength = Math.max(1, Math.min(12, Number($('length').value) || 3));
    const timeline = $('months').value, status = selectedStatus();
    let cutoffTime = 0;
    if (timeline !== 'latest') { const d = new Date(); d.setMonth(d.getMonth() - Number(timeline)); cutoffTime = d.getTime(); }
    const charRe = mode === 'letters' ? (spaces ? /^[a-z ]+$/i : /^[a-z]+$/i) : (spaces ? /^[a-z0-9 ]+$/i : /^[a-z0-9]+$/i);
    const rows = [];
    const source = status === 'pending' ? pendingRecords : status === 'any' ? all.concat(pendingRecords) : all;
    for (const record of source) {
      const m = meta(record);
      if (m.time < cutoffTime) continue;
      if (filtersDisabled) {
        if (hideCaseOnly && m.oldLower === m.newLower) continue;
        if (q && (exactMatch ? m.oldLower !== q : !m.oldLower.includes(q))) continue;
        rows.push(record); continue;
      }
      if (!charRe.test(m.oldName)) continue;
      if (changeMode === 'refined') {
        if (q) { if (exactMatch ? m.oldLower !== q : !m.oldLower.includes(q)) continue; }
        else if (m.oldName.length !== wantedLength) continue;
      } else if (q && (exactMatch ? m.oldLower !== q : !m.oldLower.includes(q))) continue;
      if (hideCaseOnly && m.oldLower === m.newLower) continue;
      if (englishOnly && !(englishWords && englishWords.has(m.oldLower))) continue;
      rows.push(record);
    }
    const sort = $('sort').value;
    rows.sort((a, b) => { const am = meta(a), bm = meta(b); if (sort === 'az') return am.oldName.localeCompare(bm.oldName); return sort === 'oldest' ? am.time - bm.time : bm.time - am.time; });
    const total = rows.length;
    const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
    currentPage = Math.min(Math.max(1, currentPage), pageCount);
    const start = (currentPage - 1) * PAGE_SIZE;
    const visible = rows.slice(start, start + PAGE_SIZE);
    $('count').textContent = total + ' matches' + (total ? ' · showing ' + (start + 1) + '–' + Math.min(start + PAGE_SIZE, total) : '');
    renderPagination(total);
    const heading=$('resultColumnHead');if(heading)heading.hidden=!visible.length;
    const englishDefinitions = englishOnly && !filtersDisabled;
    const now = Date.now();
    $('results').innerHTML = visible.map((x) => {
      const m = meta(x), isPending = m.status === 'pending', stamp = isPending ? x.createdAt : x.resolvedAt, days = stamp ? Math.floor((now - Date.parse(stamp)) / 86400000) : NaN;
      const watchedNow = !isPending && isWatched(x.oldName, x.resolvedAt);
      const historyData = encodeURIComponent(JSON.stringify([m.oldName, m.newName, x.resolvedAt || null, m.status]));
      const statusPill = isPending ? '<span class="name-status-pill pending"><span class="status-dot"></span>Pending</span>' : '<span class="name-status-pill approved"><span class="status-dot"></span>Approved</span>';
      return '<div class="row">' +
        '<button class="watch-btn ' + (watchedNow ? 'active' : '') + '" ' + (isPending ? 'disabled title="Pending WOM change — wait for approval before tracking a release window"' : 'data-watch="' + historyData + '" title="' + (watchedNow ? 'Remove from watched' : 'Watch name') + '"') + '>' + (watchedNow ? '★' : '☆') + '</button>' +
        '<div class="old ' + (englishDefinitions ? 'word-definition' : '') + '" ' + (englishDefinitions ? 'data-define="' + encodeURIComponent(m.oldName) + '" title="Show definition"' : '') + '>' + esc(displayName(m.oldName)) + (!isPending && days >= 35 ? '<span class="tag">35d+</span>' : '') + '</div>' +
        '<div class="arrow">→</div>' +
        '<div class="new"><span class="new-name-text">' + esc(displayName(m.newName)) + '</span>' + statusPill + '</div>' +
        '<button class="result-history-btn" type="button" data-result-history="' + historyData + '">Name history</button>' +
        '<div class="date" title="' + (isPending?'WOM submission date':'WOM approval / resolution date') + '">' + (stamp?resultDateHtml(stamp):'—') + '</div>' +
        '<div class="age ' + (!isPending && days >= 35 ? 'ready' : '') + '">' + (stamp ? (isPending ? 'submitted ' : '') + when(stamp) : '—') + '</div></div>';
    }).join('') || '<div class="fineprint">No matching previous names in the loaded WOM records.</div>';
    $('results').querySelectorAll('[data-watch]').forEach((b) => b.onclick = () => { const [name, newName, resolvedAt] = JSON.parse(decodeURIComponent(b.dataset.watch)); toggleWatch(name, newName, resolvedAt); });
    $('results').querySelectorAll('[data-define]').forEach((el) => el.onclick = (e) => showDefinition(decodeURIComponent(el.dataset.define), e.currentTarget));
    $('results').querySelectorAll('[data-result-history]').forEach((b) => b.onclick = () => {
      const row = b.closest('.row'); if (!row) return;
      const existing = row.nextElementSibling;
      if (existing?.classList.contains('result-history-panel')) { existing.remove(); return; }
      $('results').querySelectorAll('.result-history-panel').forEach((p) => p.remove());
      const [name, newName, resolvedAt, rowStatus] = JSON.parse(decodeURIComponent(b.dataset.resultHistory));
      b.disabled = true; b.textContent = 'Loading…';
      requestAnimationFrame(() => {
        const history = rowStatus === 'pending' ? watchedHistory({name, newName: '', resolvedAt: null, manual: true}) : stableWatchedHistory({name, newName, resolvedAt, manual: false});
        const panel = document.createElement('div');
        panel.className = 'result-history-panel';
        panel.innerHTML = history.length ? historyPanelHtml(history) : '<div class="result-history-head"><div><strong>Name-change history</strong><span>No approved cached history found for this name.</span></div><button type="button" aria-label="Close">×</button></div>';
        row.insertAdjacentElement('afterend', panel);
        panel.querySelector('button').onclick = () => panel.remove();
        b.disabled = false; b.textContent = 'Name history';
      });
    });
    setSearchBusy(false);
  }

  render = function () { const token = ++renderToken; requestAnimationFrame(() => renderPreviousNamesNow(token)); };
  if ($('filter')) $('filter').oninput = () => { clearTimeout(searchTimer); ++renderToken; setSearchBusy(true); searchTimer = setTimeout(() => render(), 220); };
  installStatusFilter(); installExactToggle(); installPagination(); installStickyControlsContainer(); installPinControlsSetting();

  const stableLoadCache = loadCache;
  loadCache = async function () { const a=await stableLoadCache(),b=await loadPendingCache();if(a||b){renderWatched();render()} };

  watchedHistory = function (item) {
    if (!item?.manual) return stableWatchedHistory(item);
    const target = cleanName(item.name).toLowerCase();
    if (!target) return [];
    const matches = [];
    for (const record of all) { const m = meta(record); if (m.oldLower === target || m.newLower === target) matches.push(record); }
    if (!matches.length) return [];
    const datedTarget = item.resolvedAt ? Date.parse(item.resolvedAt) : 0;
    const oldMatches = matches.filter((record) => meta(record).oldLower === target);
    const pool = oldMatches.length ? oldMatches : matches;
    pool.sort((a, b) => datedTarget ? Math.abs(meta(a).time - datedTarget) - Math.abs(meta(b).time - datedTarget) : meta(b).time - meta(a).time);
    const seed = pool[0], history = [seed], seen = new Set([meta(seed).oldLower + '|' + meta(seed).newLower + '|' + meta(seed).time]);
    let cursor = meta(seed).oldLower, before = meta(seed).time;
    for (let guard = 0; cursor && guard < 25; guard++) {
      let previous = null, previousTime = -Infinity;
      for (const record of all) { const m = meta(record); if (m.newLower === cursor && m.time < before && m.time > previousTime) { previous = record; previousTime = m.time; } }
      if (!previous) break;
      const pm = meta(previous), k = pm.oldLower + '|' + pm.newLower + '|' + pm.time;
      if (seen.has(k)) break;
      seen.add(k); history.unshift(previous); cursor = pm.oldLower; before = pm.time;
    }
    cursor = meta(seed).newLower;
    let after = meta(seed).time;
    for (let guard = 0; cursor && guard < 25; guard++) {
      let next = null, nextTime = Infinity;
      for (const record of all) { const m = meta(record); if (m.oldLower === cursor && m.time > after && m.time < nextTime) { next = record; nextTime = m.time; } }
      if (!next) break;
      const nm = meta(next), k = nm.oldLower + '|' + nm.newLower + '|' + nm.time;
      if (seen.has(k)) break;
      seen.add(k); history.push(next); cursor = nm.newLower; after = nm.time;
    }
    return history;
  };

  const style = document.createElement('style');
  style.textContent = `
    .results .row{grid-template-columns:34px minmax(0,1fr) 28px minmax(0,1fr) 110px 120px 92px;column-gap:14px}
    .results .old,.results .new,.results .date,.results .age{min-width:0}
    .results .new{display:flex;align-items:center;gap:8px;min-width:0}.results .new-name-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.results .new .name-status-pill{margin-left:auto;flex:0 0 auto}
    .results .date{display:flex;flex-direction:column;justify-content:center;line-height:1.22;white-space:nowrap}.result-date-day,.result-date-time{display:block}.result-date-time{margin-top:2px;color:var(--muted);font-size:10px}
    .result-history-btn{height:30px;padding:0 8px;border:1px solid #34445b;border-radius:6px;background:#121b28;color:#9eb0c8;font-size:10px;font-weight:700;white-space:nowrap;cursor:pointer;justify-self:stretch}
    .result-history-btn:hover{border-color:#536986;background:var(--panel2);color:#dce8f7}.result-history-btn:disabled{opacity:.65;cursor:wait}
    .result-history-panel{padding:11px 13px;border:1px solid #304057;border-radius:9px;background:#0c131d}
    .result-history-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding-bottom:8px;border-bottom:1px solid #243145}
    .result-history-head strong,.result-history-head span{display:block}.result-history-head strong{font-size:11px}.result-history-head span{margin-top:1px;color:#75859b;font-size:9px}
    .result-history-head button{width:25px;height:25px;border:1px solid var(--line);border-radius:7px;background:var(--panel2);color:var(--muted);cursor:pointer}
    .result-history-line{display:flex;gap:9px;padding:8px 0 3px}.result-history-line+.result-history-line{border-top:1px solid #1d2939}
    .result-history-dot{width:7px;height:7px;margin-top:5px;border-radius:50%;background:#6954e8;flex:0 0 auto}
    .result-history-line strong,.result-history-line small{display:block}.result-history-line strong{font-size:11px;color:#d9e2ed}.result-history-line small{margin-top:1px;font-size:9px;color:var(--muted)}
    .result-history-note{display:block;margin-top:8px;color:var(--muted);font-size:9px;line-height:1.45}

    .change-tools-row{grid-template-columns:260px 142px minmax(0,1fr)!important}.change-status-filter{gap:5px}.change-status-filter select{height:36px}
    .change-status-filter .select-wrap:after{top:13px}.name-status-pill{display:inline-flex;align-items:center;gap:4px;margin-left:7px;padding:2px 6px;border-radius:999px;font-size:8px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;vertical-align:2px}
    .name-status-pill .status-dot{width:6px;height:6px;border-radius:50%;display:inline-block;flex:0 0 auto}
    .name-status-pill.pending{border:1px solid #40506a;background:#182131;color:#9fb0c8}.name-status-pill.pending .status-dot{background:#8393aa}
    .name-status-pill.approved{border:1px solid #28604f;background:#101c1a;color:#35d6a3}.name-status-pill.approved .status-dot{background:#35d66d}
    .watch-btn:disabled{opacity:.35;cursor:not-allowed}

    .search-input-row{display:flex;align-items:stretch;gap:8px}.search-input-row .search-box{flex:1;min-width:0}
    .exact-match-toggle{height:36px;min-width:132px;padding:0 9px;border:1px solid var(--line);border-radius:9px;background:var(--panel2);color:var(--muted);display:flex;align-items:center;justify-content:space-between;gap:9px;text-align:left;cursor:pointer}
    .exact-match-toggle:hover{border-color:var(--line)}.exact-match-toggle.active{border-color:var(--accent);background:var(--panel2);color:#ece8ff;box-shadow:inset 0 0 0 1px #654df055}
    .exact-toggle-copy strong,.exact-toggle-copy small{display:block;white-space:nowrap}.exact-toggle-copy strong{font-size:10px}.exact-toggle-copy small{margin-top:1px;font-size:8px;color:var(--muted)}.exact-match-toggle.active .exact-toggle-copy small{color:var(--accent)}
    .exact-toggle-state{min-width:24px;text-align:center;padding:2px 5px;border-radius:999px;background:var(--panel2);color:var(--muted);font-size:8px;font-weight:800;text-transform:uppercase}.exact-match-toggle.active .exact-toggle-state{background:var(--accent);color:white}

    .previous-controls-sticky{position:relative}
    .settings-row.setting-disabled{opacity:.48}.settings-row.setting-disabled .switch{pointer-events:none}

    .pin-top-controls:not(.filter-sidepanel-ui){height:100dvh;max-height:100dvh;overflow:hidden}
    .pin-top-controls:not(.filter-sidepanel-ui) .topbar{position:relative;top:auto;z-index:5;flex:0 0 72px}
    .pin-top-controls:not(.filter-sidepanel-ui) main{height:calc(100dvh - 72px);max-height:calc(100dvh - 72px);min-height:0;display:flex;flex-direction:column;padding:14px 24px 10px;overflow:hidden}
    .pin-top-controls:not(.filter-sidepanel-ui) .tabs{flex:0 0 46px;min-height:46px;overflow:visible}
    .pin-top-controls:not(.filter-sidepanel-ui) #changes.tabpanel.active{display:flex;flex:1 1 auto;min-height:0;overflow:hidden;flex-direction:column;margin-top:8px;padding:16px 22px 10px}
    .pin-top-controls:not(.filter-sidepanel-ui) #previousControlsSticky{position:relative;top:auto;z-index:auto;flex:0 0 auto;margin:0;padding:0;background:none}
    .pin-top-controls:not(.filter-sidepanel-ui) #results{flex:1 1 auto;min-height:72px;overflow-y:auto;overscroll-behavior:contain;padding-right:5px;scrollbar-gutter:stable}
    .pin-top-controls:not(.filter-sidepanel-ui) #resultPagination{flex:0 0 auto;margin:7px 0 0;padding:8px 0 1px;background:var(--panel2)}
    .pin-top-controls:not(.filter-sidepanel-ui) #changes>.fineprint{display:none}
    .pin-top-controls:not(.filter-sidepanel-ui) #changes>#more{display:none!important}

    /* Watched: header/sub-tabs and controls stay pinned; only the active list scrolls. */
    .pin-top-controls:not(.filter-sidepanel-ui) #watched.tabpanel.active{display:flex;flex:1 1 auto;min-height:0;overflow:hidden;flex-direction:column;margin-top:8px;padding:14px 22px 10px}
    .pin-top-controls:not(.filter-sidepanel-ui) #watched>.watched-header{flex:0 0 auto}
    .pin-top-controls:not(.filter-sidepanel-ui) #watched>.watched-view.active{display:flex;flex:1 1 auto;min-height:0;overflow:hidden;flex-direction:column}
    .pin-top-controls:not(.filter-sidepanel-ui) #watchingView>.watched-toolbar-compact{flex:0 0 auto}
    .pin-top-controls:not(.filter-sidepanel-ui) #watchingView>#watchedResults{flex:1 1 auto;min-height:80px;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;padding-right:5px;margin-top:8px}
    .pin-top-controls:not(.filter-sidepanel-ui) #releasedView>#confirmedReleases{flex:1 1 auto;min-height:80px;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;margin-top:10px}

    /* Name Forge: keep generator controls pinned; only generated names scroll. */
    .pin-top-controls:not(.filter-sidepanel-ui) #forge.tabpanel.active{display:flex;flex:1 1 auto;min-height:0;overflow:hidden;flex-direction:column;margin-top:8px;padding:16px 22px 10px}
    .pin-top-controls:not(.filter-sidepanel-ui) #forge>.forge-head,
    .pin-top-controls:not(.filter-sidepanel-ui) #forge>.forge-config{flex:0 0 auto}
    @media(min-width:821px) and (min-height:821px){
      .pin-top-controls:not(.filter-sidepanel-ui) #forge>.forge-list{display:flex;flex:1 1 auto;flex-direction:column;min-height:0}
      .pin-top-controls:not(.filter-sidepanel-ui) #forge .forge-results-controls,
      .pin-top-controls:not(.filter-sidepanel-ui) #forge .forge-status-line{flex:0 0 auto}
      .pin-top-controls:not(.filter-sidepanel-ui) #forge #forgeResults{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;padding-right:5px}
    }
    .pin-top-controls:not(.filter-sidepanel-ui) footer{display:none}

    .result-pagination{display:flex;align-items:center;justify-content:center;gap:9px;margin:18px 0 2px;padding:10px 0}
    .page-numbers{display:flex;align-items:center;gap:5px}.page-arrow,.page-number{height:32px;min-width:32px;padding:0 9px;border:1px solid #314057;border-radius:7px;background:var(--panel2);color:var(--muted);font-size:11px;font-weight:750;cursor:pointer}
    .page-arrow{font-size:18px;line-height:1}.page-arrow:hover:not(:disabled),.page-number:hover{border-color:var(--line);color:#fff;background:var(--panel2)}.page-number.active{border-color:var(--accent);background:var(--panel2);color:#fff;box-shadow:inset 0 0 0 1px #654df055}.page-arrow:disabled{opacity:.3;cursor:not-allowed}.page-ellipsis{min-width:22px;text-align:center;color:var(--muted)}.page-summary{margin:0 3px;color:var(--muted);font-size:10px;white-space:nowrap}

    .change-mode{overflow:hidden}.change-mode span{white-space:normal!important;line-height:1.15}.change-mode strong{white-space:nowrap}.change-mode-switch{min-width:0}.change-mode{min-width:0}

    .filter-sidepanel-ui .change-tools-row{display:grid!important;grid-template-columns:1fr!important}.filter-sidepanel-ui .change-status-filter{width:100%}.filter-sidepanel-ui .search-input-row{display:grid;grid-template-columns:1fr}.filter-sidepanel-ui .exact-match-toggle{width:100%;min-width:0}
    .filter-sidepanel-ui .results .row{grid-template-columns:34px minmax(0,1fr) 14px minmax(0,1.08fr) 74px 78px 62px;column-gap:6px;padding:10px 9px}
    .filter-sidepanel-ui .results .old{font-size:14px}.filter-sidepanel-ui .results .new{gap:4px}
    .filter-sidepanel-ui .results .new .name-status-pill{padding:2px 4px;font-size:7px;letter-spacing:0}.filter-sidepanel-ui .results .new .status-dot{width:5px;height:5px}
    .filter-sidepanel-ui .result-history-btn{height:28px;padding:0 4px;font-size:8px}.filter-sidepanel-ui .results .date,.filter-sidepanel-ui .results .age{font-size:9px;overflow:hidden}.filter-sidepanel-ui .results .date{white-space:normal}.filter-sidepanel-ui .result-date-day,.filter-sidepanel-ui .result-date-time{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.filter-sidepanel-ui .result-date-time{font-size:9px}.filter-sidepanel-ui .results .age{white-space:nowrap;text-overflow:ellipsis}

    @media(max-width:1100px){.filter-sidepanel-ui .results .row{grid-template-columns:32px minmax(0,.95fr) 12px minmax(0,1.05fr) 70px 74px 58px;column-gap:5px}.filter-sidepanel-ui .results .new .name-status-pill{max-width:58px;overflow:hidden}.filter-sidepanel-ui .result-history-btn{font-size:7.5px}}
    @media(max-width:900px){.change-tools-row{grid-template-columns:1fr 140px!important}.change-quick-search{grid-column:1/-1}}
    @media(max-width:820px){.results .row,.filter-sidepanel-ui .results .row{grid-template-columns:34px 1fr 24px 1fr}.result-history-btn{grid-column:2/5;justify-self:start}.results .date,.results .age{grid-column:4}.result-history-panel{margin-bottom:4px}.search-input-row{display:grid;grid-template-columns:1fr}.exact-match-toggle{width:100%;min-width:0}.result-pagination{flex-wrap:wrap}.page-summary{order:3;width:100%;text-align:center}.pin-top-controls:not(.filter-sidepanel-ui){height:auto;max-height:none;overflow:auto}.pin-top-controls:not(.filter-sidepanel-ui) .topbar{position:sticky;top:0}.pin-top-controls:not(.filter-sidepanel-ui) main{height:auto;max-height:none;display:block;overflow:visible;padding-top:35px}.pin-top-controls:not(.filter-sidepanel-ui) #changes.tabpanel.active,.pin-top-controls:not(.filter-sidepanel-ui) #watched.tabpanel.active,.pin-top-controls:not(.filter-sidepanel-ui) #forge.tabpanel.active{display:block;overflow:visible}.pin-top-controls:not(.filter-sidepanel-ui) #watched>.watched-view.active{display:block;overflow:visible}.pin-top-controls:not(.filter-sidepanel-ui) #watchingView>#watchedResults,.pin-top-controls:not(.filter-sidepanel-ui) #releasedView>#confirmedReleases{overflow:visible}.pin-top-controls:not(.filter-sidepanel-ui) #results,.pin-top-controls:not(.filter-sidepanel-ui) #watched>#watchedResults{overflow:visible}.pin-top-controls:not(.filter-sidepanel-ui) #changes>.fineprint,.pin-top-controls:not(.filter-sidepanel-ui) #watched>.fineprint{display:block}.pin-top-controls:not(.filter-sidepanel-ui) footer{display:block}}
  `;
  document.head.appendChild(style);
})();
