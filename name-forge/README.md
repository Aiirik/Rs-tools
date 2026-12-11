# Rune Name Forge integration

Imported from source commit bf1b1b83c4db84d211f834735b93096aea278f98. The original repository is unchanged. The personal sample release record is intentionally not copied. Word-list attribution: curated short-word list plus Alan Beale's public-domain 3esl list (https://github.com/en-wl/wordlist/blob/rel-2020.12.07/alt12dicts/3esl.txt).

## Static client
Open Previous Names, Watched Names or Name Forge from RS3 Tools navigation. Local generation, built-in English words, manual watched names and shortlists work without an API. WOM history, live checks, full dictionary, online words and definitions require the backend. Offline errors are not proof of name availability. Existing local-storage data on the original browser origin does not transfer automatically.

## Backend (Node.js 18+)
Run backend/server.js on a trusted machine with persistent writable disk; no npm dependencies. Generate a random token with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Set FORGE_API_TOKEN in the environment and start `node server.js` from backend/. Default bind: 127.0.0.1:8787. Set PORT if needed. Use a trusted HTTPS reverse proxy or private HTTPS tunnel, not a raw public port. Default browser origin is https://aiirik.github.io; override with FORGE_ALLOWED_ORIGIN if needed. All token holders share the cache and update/stop controls. Keep token out of Git and URLs. Enter API origin and token under Name Forge settings on each device. Do not expose the backend data directory as static files on your server. GitHub Pages cannot run Node.

Original WOM pacing, cooldown and cache logic retained. External service availability is not guaranteed. Datamuse announced an API key requirement starting February 1, 2027.
