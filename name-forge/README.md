# Rune Name Forge: device storage + Cloudflare Worker

RS3 Tools remains on GitHub Pages. No home server, local launcher, Docker, paid database, or custom domain is required. The original Rune Name Forge repository is unchanged.

## One-time Cloudflare deployment

1. Open https://dash.cloudflare.com/ and choose Workers & Pages > Create application > Import a repository (GitHub).
2. Authorize access to Aiirik/Rs-tools only. Select main as production branch.
3. Set Worker name **rs-tools**, root directory **name-forge/worker**, build command blank, deploy command **npx wrangler deploy**. Disable non-production previews if offered. The committed wrangler.json includes the SQLite-backed rate gate binding and migration. Keep the Workers Free plan. If asked for a build watch path, use name-forge/worker/**.
4. Deploy. Open the Worker > Settings > Variables and Secrets. Add a runtime **Secret** named **FORGE_API_TOKEN**, value a randomly generated password of 32 or more characters. Use a password manager; do not commit or share the secret. Deploy the change if prompted. Optional future runtime secret DATAMUSE_API_KEY if the provider requires one.
5. In Cloudflare Domains, enable the Production workers.dev URL (https://rs-tools.aiirik.workers.dev); leave Preview disabled. Open https://aiirik.github.io/Rs-tools/#name-forge, open the name tool gear / Live offline badge, enter only the private access key, then Connect. The Worker address is preconfigured and read-only. Repeat on your other devices. Do not paste a Cloudflare account API token.
6. Open Previous Names, choose a small cache range first, and click Update WOM cache. Test a known player in Name Forge before using bulk checks.

Cloudflare Git integration handles subsequent Worker code deployments. Site-only changes stay on GitHub Pages. The Worker has fixed upstream endpoints, token authentication, exact browser origin CORS, no arbitrary URL forwarding, and global request pacing through a Durable Object. Only rate-limit timestamps and cooldown counters persist in Cloudflare, not the WOM history or personal lists. Upstream lookups necessarily transmit the names/words requested. Free-tier quotas and upstream availability still apply. Jagex may reject data-center requests; these are errors, never inferred name availability.

## Device storage

Approved and pending WOM history and the full downloaded English dictionary live in IndexedDB. Existing watched names, release records, shortlist, generator history, check cache and preferences remain in their original localStorage keys. No login or recurring token entry is needed on a configured browser. Data is not synced between devices. Local history is readable offline. The original standalone application's browser origin is separate; its data is not automatically migrated.

Update latest scans new approved records to the first known overlap. Range updates refresh the pending snapshot and save each approved page transactionally, with a resumable checkpoint if stopped or rate-limited. A pending snapshot replaces the old one only when fully received. Keep the name tools open during a cache update; leaving the tools/closing the tab stops the browser job. Saved pages survive. The global WOM gate enforces 3.4 seconds between requests and up to 450 per rolling hour; large first downloads may need multiple sessions. Rate limits can stop an update rather than trigger aggressive retries.

Settings > On-device storage: export/import history and personal lists (excluding the secret and re-downloadable dictionary), clear cache while retaining personal lists, request persistent browser storage. Clearing browser data or browser eviction can still remove local data; export backups regularly. Backup import replaces local lists and history; export first if necessary.

Bundled word list attribution: curated short-word list plus Alan Beale's public-domain 3esl list (https://github.com/en-wl/wordlist/blob/rel-2020.12.07/alt12dicts/3esl.txt). Full dictionary comes from dwyl/english-words. The original generation engine remains unchanged. Live name checks provide evidence, not guaranteed name availability.

## Testing

From name-forge/worker, run npm test (Node 20+). No external dependencies needed for these mocked checks. Live verification requires deployment and the private token. Browser IndexedDB and layout should also be tested in the target browsers.
