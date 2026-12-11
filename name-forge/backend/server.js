const http = require("http");
const fs = require("fs");
const path = require("path");
const https = require("https");
const { randomUUID, timingSafeEqual } = require("node:crypto");
const API_TOKEN=process.env.FORGE_API_TOKEN||"";
const ALLOWED_ORIGIN=process.env.FORGE_ALLOWED_ORIGIN||"https://aiirik.github.io";
if(API_TOKEN.length<32){console.error("Set FORGE_API_TOKEN to a private random token of at least 32 characters.");process.exit(1)}
const { loadOnlineWords } = require("./forge-online-words");

const PORT = process.env.PORT || 8787;
const launcherInstance = process.env.RUNE_FORGE_INSTANCE;
const instanceId = launcherInstance || randomUUID();
const ROOT = __dirname;
const WOM_HOST = "api.wiseoldman.net";
const WOM_PATH = "/v2/names";
const CACHE_FILE = path.join(ROOT, "wom-cache.json");
const LOCAL_DATA_DIR = process.platform === "win32" && process.env.LOCALAPPDATA
  ? path.join(process.env.LOCALAPPDATA, "RuneNameForge")
  : ROOT;
const DICT_FILE = path.join(LOCAL_DATA_DIR, "english-words-full.txt");
const DICT_URL = "https://raw.githubusercontent.com/dwyl/english-words/master/words_alpha.txt";
const DICT_MIN_SIZE = 1_000_000;

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let lastRequest = 0;
let forgeWomCooldown = 0;
const forgeWomRequests = [];
let syncing = null;
let stopRequested = false;
let dictionaryDownload = null;
let saveTimer = null;
let saveDirty = false;

let syncState = {
  running: false,
  pages: 0,
  added: 0,
  total: 0,
  pendingTotal: 0,
  error: null,
  startedAt: null,
  offset: 0,
  phase: null,
  rangeMonths: null,
  stopped: false,
};

let db = {
  version: 3,
  records: [],
  pendingRecords: [],
  pendingComplete: false,
  complete: false,
  lastSync: null,
  pendingLastSync: null,
  historyOffset: 0,
};

try {
  if (fs.existsSync(CACHE_FILE)) {
    const cached = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8"));
    if (cached && Array.isArray(cached.records)) {
      db = { ...db, ...cached, version: 3 };
      if (!Array.isArray(db.pendingRecords)) db.pendingRecords = [];
      if (!Number.isFinite(db.historyOffset) || db.historyOffset < 0) db.historyOffset = 0;
    }
  }
} catch (error) {
  console.warn("Could not read cache:", error.message);
}

function saveNow() {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(db), "utf8");
    saveDirty = false;
    return true;
  } catch (error) {
    saveDirty = true;
    console.warn("Cache save delayed:", error.code || error.message);
    return false;
  }
}
function save() {
  saveDirty = true;
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; saveNow(); }, 750);
}
function flushSave() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  return saveNow();
}
function send(res, status, data, type = "application/json; charset=utf-8") {
  if (res.writableEnded) return;
  const body = typeof data === "string" ? data : JSON.stringify(data);
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(body);
}

function dictionaryReady() {
  try { return fs.existsSync(DICT_FILE) && fs.statSync(DICT_FILE).size >= DICT_MIN_SIZE; }
  catch { return false; }
}
function downloadDictionary() {
  if (dictionaryReady()) return Promise.resolve();
  fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  if (dictionaryDownload) return dictionaryDownload;
  dictionaryDownload = new Promise((resolve, reject) => {
    const temp = DICT_FILE + ".download";
    const out = fs.createWriteStream(temp);
    const fail = (error) => {
      out.destroy();
      try { fs.unlinkSync(temp); } catch {}
      reject(error);
    };
    const req = https.get(DICT_URL, {
      headers: { "User-Agent": "Rune-Name-Forge/1.3 personal-use; github.com/Aiirik/rune-name-forge", Accept: "text/plain" },
    }, (response) => {
      if (response.statusCode !== 200) { response.resume(); return fail(new Error("Dictionary source returned " + response.statusCode)); }
      response.pipe(out);
      out.on("finish", () => out.close(() => {
        try {
          if (fs.existsSync(DICT_FILE)) fs.unlinkSync(DICT_FILE);
          fs.renameSync(temp, DICT_FILE);
          if (!dictionaryReady()) throw new Error("Downloaded dictionary is incomplete");
          resolve();
        } catch (error) { fail(error); }
      }));
    });
    req.setTimeout(30_000, () => req.destroy(new Error("Dictionary download timed out")));
    req.on("error", fail);
    out.on("error", fail);
  }).finally(() => { dictionaryDownload = null; });
  return dictionaryDownload;
}

function jsonRequest(hostname, requestPath, parser, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const req = https.request({ hostname, path: requestPath, method: "GET", headers: { "User-Agent": "Mozilla/5.0 RuneNameForge/1.7", Accept: "application/json" } }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { if (body.length < 200000) body += chunk; });
      response.on("end", () => {
        if (response.statusCode === 404) return resolve(null);
        if (response.statusCode !== 200) return reject(new Error(hostname + " returned HTTP " + response.statusCode));
        try { resolve(parser(JSON.parse(body))); } catch { reject(new Error("Invalid JSON response")); }
      });
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error(hostname + " timed out")));
    req.on("error", reject);
    req.end();
  });
}
function lookupDefinition(word) {
  const safe = String(word || "").trim().toLowerCase();
  if (!/^[a-z-]{1,40}$/.test(safe)) return Promise.reject(new Error("Invalid dictionary word"));
  return jsonRequest("api.dictionaryapi.dev", "/api/v2/entries/en/" + encodeURIComponent(safe), (data) => {
    const m = data?.[0]?.meanings?.find((x) => x?.definitions?.[0]?.definition) || data?.[0]?.meanings?.[0];
    const d = m?.definitions?.[0]?.definition;
    return d ? { word: safe, partOfSpeech: m.partOfSpeech || "", definition: d } : null;
  }, 4500);
}
function lookupWiktionaryDefinition(word) {
  const safe = String(word || "").trim().toLowerCase();
  if (!/^[a-z-]{1,40}$/.test(safe)) return Promise.reject(new Error("Invalid dictionary word"));
  return jsonRequest("en.wiktionary.org", "/api/rest_v1/page/definition/" + encodeURIComponent(safe), (data) => {
    const entries = Array.isArray(data.en) ? data.en : [];
    const cleaned = entries.map((item) => ({
      item,
      d: String(item?.definitions?.[0]?.definition || "").replace(/<[^>]*>/g, "").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").trim(),
    })).filter((x) => x.d);
    const preferred = cleaned.find((x) => ["noun","verb","adjective","adverb","pronoun","preposition","conjunction","interjection"].includes(String(x.item.partOfSpeech || "").toLowerCase()))
      || cleaned.find((x) => !["symbol","proper noun","abbreviation","initialism"].includes(String(x.item.partOfSpeech || "").toLowerCase()));
    return preferred ? { word: safe, partOfSpeech: preferred.item.partOfSpeech || "", definition: preferred.d } : null;
  }, 5000);
}

function checkHiscore(name, game) {
  return new Promise((resolve, reject) => {
    const safeName = String(name || "").trim();
    if (!safeName || safeName.length > 12) return reject(new Error("Invalid RuneScape name"));
    const requestOptions = {
      hostname: "secure.runescape.com",
      path: (game === "rs" ? "/m=hiscore" : "/m=hiscore_oldschool") + "/index_lite.ws?player=" + encodeURIComponent(safeName),
      method: "GET",
      headers: { "User-Agent": "Mozilla/5.0 RuneNameForge/1.4", Accept: "text/plain,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9", Connection: "close" },
    };
    const req = https.request(requestOptions, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { if (body.length < 4096) body += chunk; });
      response.on("end", () => {
        const status = response.statusCode || 0;
        if (status === 200 && /^-?\d+,-?\d+,-?\d+(?:\r?\n|$)/.test(body)) return resolve({ found: true, status });
        if (status === 404) return resolve({ found: false, status });
        const service = game === "rs" ? "RuneScape HiScores" : "OSRS HiScores";
        const error = new Error(status === 200 ? service + " returned an unexpected result" : service + " returned HTTP " + status);
        error.upstreamStatus = status;
        if (status === 429) error.retryAfterMs = retryAfterMs(response.headers?.["retry-after"]);
        reject(error);
      });
    });
    req.setTimeout(10_000, () => req.destroy(new Error("OSRS HiScores request timed out")));
    req.on("error", reject);
    req.end();
  });
}

function characterKey(value) {
  return typeof value === "string" ? value.toLowerCase().replace(/_/g, " ").trim() : "";
}

function retryAfterMs(value) {
  const seconds = Number(value);
  if (value && Number.isFinite(seconds)) return Math.max(1000, seconds * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(1000, date - Date.now()) : 60_000;
}

function reserveForgeWomRequest() {
  const now = Date.now();
  const hour = 3_600_000;
  while (forgeWomRequests[0] <= now - hour) forgeWomRequests.shift();
  const hourLimit = forgeWomRequests.length >= 450 ? forgeWomRequests[0] + hour : 0;
  const next = Math.max(lastRequest + 3400, hourLimit, forgeWomCooldown);
  if (syncing) return {status: 503, error: "WOM profile checks paused while the local name history syncs.", retryAfterMs: 15_000};
  if (next > now) return {status: 429, error: "WOM profile checks are waiting for the request limit.", retryAfterMs: next - now};
  lastRequest = now;
  forgeWomRequests.push(now);
  return null;
}

async function checkForgeProfile(name, source) {
  const isWom = source === "wom";
  const label = isWom ? "Wise Old Man" : "Jagex Player Data";
  const player = encodeURIComponent(name);
  const target = isWom
    ? "https://" + WOM_HOST + "/v2/players/" + player
    : "https://secure.runescape.com/m=adventurers-log/api/v1/playerData/" + player + "?includeSkills=true";
  if (isWom) {
    const deferred = reserveForgeWomRequest();
    if (deferred) return deferred;
  }
  const response = await fetch(target, {
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    headers: {Accept: "application/json", "User-Agent": "Rune-Name-Forge/2.1 personal-use; github.com/Aiirik/rune-name-forge"},
  });
  if (response.status === 429) {
    const wait = retryAfterMs(response.headers.get("Retry-After"));
    if (isWom) forgeWomCooldown = Date.now() + wait;
    await response.body?.cancel();
    return {status: 429, error: label + " is rate-limiting requests.", retryAfterMs: wait};
  }
  const data = await response.json().catch(() => null);
  const normalized = characterKey(isWom ? data?.username : data?.name);
  if (response.ok && normalized && !data?.error) {
    return {status: 200, found: normalized === name && !(isWom && data.status === "archived")};
  }
  if (!isWom && [400, 403, 404].includes(response.status) && data?.error === "PLAYER_NOT_MEMBER") {
    return {status: 200, found: true};
  }
  const missing = isWom
    ? data?.code === "PLAYER_NOT_FOUND" || /^Player not found\.?$/i.test(data?.message || "")
    : data?.error === "PLAYER_NOT_FOUND";
  if (response.status === 404 && missing) return {status: 200, found: false};
  return {status: 502, error: label + " did not return a player lookup result."};
}

function requestPage(offset, status = "approved") {
  return new Promise((resolve, reject) => {
    const requestPath = WOM_PATH + "?status=" + encodeURIComponent(status) + "&limit=50&offset=" + offset;
    const req = https.request({
      hostname: WOM_HOST,
      path: requestPath,
      method: "GET",
      headers: { "User-Agent": "Rune-Name-Forge/1.3 personal-use; github.com/Aiirik/rune-name-forge", Accept: "application/json" },
    }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => (body += chunk));
      response.on("end", () => {
        if (response.statusCode !== 200) return reject(new Error("WOM returned " + response.statusCode));
        try { resolve(JSON.parse(body)); } catch { reject(new Error("Invalid WOM response")); }
      });
    });
    req.setTimeout(30_000, () => req.destroy(new Error("WOM request timed out")));
    req.on("error", reject);
    req.end();
  });
}
function key(record) {
  return [record.id || "", record.oldName || "", record.newName || "", record.resolvedAt || record.createdAt || ""].join("|");
}
async function fetchWom(offset, status = "approved") {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await sleep(Math.max(0, 3200 - (Date.now() - lastRequest)));
    lastRequest = Date.now();
    try { return await requestPage(offset, status); }
    catch (error) {
      if (attempt === 3) throw error;
      syncState = { ...syncState, retrying: true, retryAttempt: attempt, retryOffset: offset };
      await sleep(2000 * attempt);
    }
  }
}

async function syncPendingSnapshot() {
  const snapshot = [];
  let offset = 0;
  let completed = false;
  db.pendingComplete = false;
  while (!stopRequested) {
    const data = await fetchWom(offset, "pending");
    if (!Array.isArray(data) || !data.length) { completed = true; break; }
    for (const record of data) if (record?.oldName) snapshot.push({ ...record, status: "pending" });
    db.pendingRecords = snapshot.slice();
    db.pendingLastSync = new Date().toISOString();
    save();
    syncState = { ...syncState, phase: "pending", pages: syncState.pages + 1, pendingTotal: snapshot.length, offset, retrying: false };
    if (data.length < 50) { completed = true; break; }
    offset += data.length;
  }
  db.pendingRecords = snapshot.slice();
  db.pendingLastSync = new Date().toISOString();
  db.pendingComplete = completed && !stopRequested;
  flushSave();
}

function addApprovedPage(data, known, cutoffTime = null) {
  let added = 0;
  let overlap = false;
  let reachedCutoff = false;
  for (const raw of data) {
    if (!raw?.oldName || !raw?.resolvedAt) continue;
    const time = Date.parse(raw.resolvedAt);
    if (cutoffTime !== null && Number.isFinite(time) && time < cutoffTime) {
      reachedCutoff = true;
      continue;
    }
    const record = { ...raw, status: "approved" };
    const k = key(record);
    if (known.has(k)) { overlap = true; continue; }
    known.add(k);
    db.records.push(record);
    added++;
  }
  return { added, overlap, reachedCutoff };
}

async function syncApprovedLatest(known) {
  let added = 0;
  for (let offset = 0, checked = 0; checked < 1000 && !stopRequested; checked++, offset += 50) {
    const data = await fetchWom(offset, "approved");
    if (!Array.isArray(data) || !data.length) break;
    const page = addApprovedPage(data, known);
    added += page.added;
    syncState = { ...syncState, phase: "latest", pages: syncState.pages + 1, added: syncState.added + page.added, total: db.records.length, offset, retrying: false };
    db.lastSync = new Date().toISOString();
    save();
    if (page.overlap) break;
  }
  return added;
}

async function syncApprovedRange(known, months) {
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - months);
  const cutoffTime = cutoff.getTime();
  let added = 0;
  for (let offset = 0; !stopRequested; offset += 50) {
    const data = await fetchWom(offset, "approved");
    if (!Array.isArray(data) || !data.length) break;
    const page = addApprovedPage(data, known, cutoffTime);
    added += page.added;
    syncState = { ...syncState, phase: "range", rangeMonths: months, pages: syncState.pages + 1, added: syncState.added + page.added, total: db.records.length, offset, retrying: false };
    db.lastSync = new Date().toISOString();
    save();
    if (page.reachedCutoff || data.length < 50) break;
  }
  return added;
}

async function syncApprovedHistory(known) {
  let added = 0;
  let offset = Math.max(0, Number(db.historyOffset) || 0);
  while (!stopRequested && !db.complete) {
    const data = await fetchWom(offset, "approved");
    if (!Array.isArray(data) || !data.length) { db.complete = true; break; }
    const page = addApprovedPage(data, known);
    added += page.added;
    offset += data.length;
    db.historyOffset = offset;
    syncState = { ...syncState, phase: "history", pages: syncState.pages + 1, added: syncState.added + page.added, total: db.records.length, offset, retrying: false };
    db.lastSync = new Date().toISOString();
    save();
    if (data.length < 50) { db.complete = true; break; }
  }
  return added;
}

async function syncCache(mode = "range", rangeMonths = 6) {
  if (syncing) return syncing;
  stopRequested = false;
  const months = Math.max(1, Math.min(120, Number(rangeMonths) || 6));
  syncState = {
    running: true,
    pages: 0,
    added: 0,
    total: db.records.length,
    pendingTotal: db.pendingRecords.length,
    error: null,
    startedAt: new Date().toISOString(),
    offset: 0,
    phase: mode === "latest" ? "latest" : "pending",
    rangeMonths: mode === "range" ? months : null,
    retrying: false,
    stopped: false,
  };

  syncing = (async () => {
    // "Update latest" must stay the quick newest-to-known overlap scan it used to be.
    // It intentionally ignores the range dropdown and does not perform a full pending
    // snapshot refresh first. Range/history updates still refresh Pending as part of
    // their broader cache pass.
    if (mode !== "latest") {
      await syncPendingSnapshot();
      if (stopRequested) return;
    }

    const known = new Set(db.records.map(key));
    if (mode === "latest") await syncApprovedLatest(known);
    else if (mode === "history") await syncApprovedHistory(known);
    else await syncApprovedRange(known, months);

    syncState.stopped = stopRequested;
    db.records.sort((a, b) => new Date(b.resolvedAt) - new Date(a.resolvedAt));
    db.lastSync = new Date().toISOString();
    flushSave();
  })()
    .catch((error) => { syncState.error = error.message; throw error; })
    .finally(() => {
      syncState.running = false;
      syncState.total = db.records.length;
      syncState.pendingTotal = db.pendingRecords.length;
      syncing = null;
      stopRequested = false;
    });
  return syncing;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const origin=req.headers.origin;
    if(origin&&origin!==ALLOWED_ORIGIN)return send(res,403,{error:"Origin not allowed"});
    if(origin===ALLOWED_ORIGIN){res.setHeader("Access-Control-Allow-Origin",ALLOWED_ORIGIN);res.setHeader("Vary","Origin");res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type");res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");}
    if(req.method==="OPTIONS"){res.writeHead(204);return res.end()}
    const given=Buffer.from(req.headers.authorization||""),expected=Buffer.from("Bearer "+API_TOKEN);
    if(given.length!==expected.length||!timingSafeEqual(given,expected))return send(res,401,{error:"Invalid API token"});
    if(!["GET","POST"].includes(req.method))return send(res,405,{error:"Method not allowed"});
    if(!url.pathname.startsWith("/api/"))return send(res,404,{error:"API routes only"});

    if (url.pathname === "/api/health") return send(res, 200, {
      ok: true,
      instanceId,
      node: process.version,
      cached: db.records.length,
      pendingCached: db.pendingRecords.length,
      pendingComplete: db.pendingComplete,
      lastSync: db.lastSync,
      pendingLastSync: db.pendingLastSync,
      dictionaryReady: dictionaryReady(),
      // Do not expose local filesystem paths.
    });

    if (url.pathname === "/api/dictionary") {
      try {
        await downloadDictionary();
        return fs.readFile(DICT_FILE, (error, data) => {
          if (error) return send(res, 500, { error: error.message });
          res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
          res.end(data);
        });
      } catch (error) { return send(res, 502, { error: error.message }); }
    }

    if (url.pathname === "/api/definition") {
      const word = String(url.searchParams.get("word") || "").trim();
      try {
        let result = null;
        let primaryError = null;
        try { result = await lookupDefinition(word); } catch (error) { primaryError = error; }
        if (!result) {
          try { result = await lookupWiktionaryDefinition(word); }
          catch (error) {
            if (primaryError) throw new Error(primaryError.message + "; fallback: " + error.message);
            throw error;
          }
        }
        if (!result) return send(res, 404, { error: "No definition found" });
        return send(res, 200, result);
      } catch (error) { return send(res, 502, { error: error.message }); }
    }

    if (url.pathname === "/api/hiscore") {
      const name = String(url.searchParams.get("name") || "").trim();
      const game = url.searchParams.get("game") || "osrs";
      if (!name || name.length > 12) return send(res, 400, { error: "Enter a valid RuneScape name" });
      if (game !== "osrs" && game !== "rs") return send(res, 400, { error: "Invalid HiScores game" });
      try {
        const result = await checkHiscore(name, game);
        return send(res, 200, { name, found: result.found, upstreamStatus: result.status });
      } catch (error) {
        return send(res, error.upstreamStatus === 429 ? 429 : 502, {
          error: error.message, upstreamStatus: error.upstreamStatus, retryAfterMs: error.retryAfterMs,
        });
      }
    }

    if (url.pathname === "/api/forge/words" && req.method === "GET") {
      const selection = url.searchParams.get("length") || "";
      const length = Number(selection);
      if (!Number.isInteger(length) || length < 1 || length > 12 || String(length) !== selection) {
        return send(res, 400, { error: "Choose a word length from 1 to 12." });
      }
      try {
        return send(res, 200, await loadOnlineWords(length));
      } catch {
        return send(res, 502, { error: "Online word sources are unavailable." });
      }
    }

    if (url.pathname === "/api/forge/profile") {
      const name = characterKey(url.searchParams.get("name"));
      const source = url.searchParams.get("source");
      if (!/^[a-z0-9]+(?: [a-z0-9]+)*$/.test(name) || name.length > 12) return send(res, 400, { error: "Enter a valid RuneScape name" });
      if (source !== "profile" && source !== "wom") return send(res, 400, { error: "Invalid player lookup source" });
      try {
        const {status, ...result} = await checkForgeProfile(name, source);
        return send(res, status, result);
      } catch {
        return send(res, 502, { error: "Player lookup did not complete." });
      }
    }

    if (url.pathname === "/api/cache") return send(res, 200, {
      records: db.records,
      total: db.records.length,
      lastSync: db.lastSync,
      historyOffset: db.historyOffset,
      complete: db.complete,
    });

    if (url.pathname === "/api/pending-cache") return send(res, 200, {
      records: db.pendingRecords,
      total: db.pendingRecords.length,
      lastSync: db.pendingLastSync,
      complete: db.pendingComplete,
    });

    if (url.pathname === "/api/sync-status") return send(res, 200, {
      ...syncState,
      total: db.records.length,
      pendingTotal: db.pendingRecords.length,
      pendingComplete: db.pendingComplete,
      lastSync: db.lastSync,
      pendingLastSync: db.pendingLastSync,
      savePending: saveDirty,
    });

    if (url.pathname === "/api/sync") {
      const requested = String(url.searchParams.get("mode") || "range").toLowerCase();
      const mode = requested === "latest" ? "latest" : requested === "history" ? "history" : "range";
      const months = Math.max(1, Math.min(120, Number(url.searchParams.get("months")) || 6));
      if (!syncing) syncCache(mode, months).catch((error) => console.error("WOM sync error:", error.message));
      return send(res, 202, { ok: true, started: true, mode, months: mode === "range" ? months : null, total: db.records.length, pendingTotal: db.pendingRecords.length });
    }

    if (url.pathname === "/api/stop" && req.method === "POST") {
      stopRequested = true;
      return send(res, 200, { ok: true, stopping: Boolean(syncing), historyOffset: db.historyOffset });
    }

    return send(res,404,{error:"Unknown API route"});
  } catch (error) {
    console.error(error);
    send(res, 500, { error: error.message });
  }
});

server.on("error", (error) => {
  console.error("\nCould not start Rune Name Forge:", error.message);
  if (error.code === "EADDRINUSE") console.error("Port " + PORT + " is already in use. Close the old Rune Name Forge window/server and try again.");
  process.exit(1);
});

// The launcher closes this private pipe to stop its own server.
if (launcherInstance) {
  process.stdin.once("end", () => {
    const saved = !saveDirty || flushSave();
    process.exit(saved ? 0 : 1);
  });
  process.stdin.resume();
}

server.listen(PORT, process.env.FORGE_BIND_HOST || "127.0.0.1", () => {
  console.log(
    "\nRune Name Forge is running" +
    "\nCached WOM approved records: " + db.records.length.toLocaleString() +
    "\nCached WOM pending records: " + db.pendingRecords.length.toLocaleString() +
    "\nOpen: http://localhost:" + PORT +
    (launcherInstance ? "\n" : "\nPress Ctrl+C to stop.\n")
  );
});
