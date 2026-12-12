const cache = new Map();
const userAgent = "RuneNameForge/2.1 (https://github.com/Aiirik/rune-name-forge)";

function isExactWord(word, length) {
  return typeof word === "string" && word.length === length && !/[^a-z]/.test(word) &&
    (/[aeiouy]/.test(word) || word === "nth" || word === "cwm");
}

async function fetchJson(url) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(6000),
    headers: { Accept: "application/json", "User-Agent": userAgent },
  });
  if (!response.ok) throw new Error("Word source returned HTTP " + response.status);
  return response.json();
}

function isWordDefinition(definition) {
  if (typeof definition !== "string") return false;
  const gloss = definition.slice(definition.indexOf("\t") + 1).trim();
  return Boolean(gloss) && !/\b(?:abbreviations?|initialisms?|acronyms?|proper noun|given name|surname|airport code|country code|currency code)\b/i.test(gloss);
}

async function datamuseWords(length, apiKey) {
  const query = new URLSearchParams({ sp: "?".repeat(length), md: "d", max: "1000" });
  if (apiKey) query.set("key", apiKey);
  const rows = await fetchJson("https://api.datamuse.com/words?" + query);
  if (!Array.isArray(rows)) throw new Error("Invalid Datamuse response");
  return rows.filter(row => isExactWord(row?.word, length) && Array.isArray(row.defs) &&
    row.defs.some(isWordDefinition)).map(row => row.word);
}

async function wiktionaryWords(length) {
  const query = new URLSearchParams({
    action: "query", list: "categorymembers", cmtitle: "Category:English " + length + "-letter words",
    cmnamespace: "0", cmprop: "title", cmlimit: "max", format: "json",
  });
  const response = await fetchJson("https://en.wiktionary.org/w/api.php?" + query);
  const rows = response?.query?.categorymembers;
  if (!Array.isArray(rows)) throw new Error("Invalid Wiktionary response");
  return rows.map(row => row?.title).filter(word => isExactWord(word, length));
}

function loadOnlineWords(length, apiKey) {
  const previous = cache.get(length);
  if (previous && Date.now() < previous.expires) return previous.request;

  const sources = [datamuseWords(length, apiKey)];
  // Wiktionary organizes English headwords by length only for one to three letters.
  if (length <= 3) sources.push(wiktionaryWords(length));
  const entry = { expires: Infinity, request: null };
  entry.request = Promise.allSettled(sources).then(results => {
    const available = results.filter(result => result.status === "fulfilled");
    if (!available.length) throw new Error("Online word sources unavailable");
    const partial = available.length < results.length;
    entry.expires = Date.now() + (partial ? 5 * 60 * 1000 : 6 * 60 * 60 * 1000);
    return { words: [...new Set(available.flatMap(result => result.value))], partial };
  }).catch(error => {
    cache.delete(length);
    throw error;
  });
  cache.set(length, entry);
  return entry.request;
}

export { loadOnlineWords };
