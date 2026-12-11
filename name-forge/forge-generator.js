const forgeGenerator = (() => {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';
  const vowels = 'aeiouy';
  const consonants = 'bcdfghjklmnpqrstvwxz';
  const rareLetters = 'jqvxz';
  const onsets = ['br','cr','dr','fl','fr','gl','gr','kl','kr','pr','sh','sk','sl','sm','sn','sp','st','tr','vr','wr',...consonants];
  const endings = ['n','r','l','s','t','m','x','d','k','sh','th','nd','nt','rd','st','sk','rn','rk','ng','ch','ck','ld'];
  const wordBank = ['shift','ghost','void','stone','frost','shade','ember','quick','vivid','lunar','ashen','storm','cinder','night','valor','rune','blade','flame','dream','steel','cloud','grave','spark','thorn','wolf','crow','king','mage','iron','dark','light','wild','mist','dusk','dawn','wyrm','echo','nova','onyx','jade','zero','flux','rift','vex','zen'];
  const clean = value => String(value ?? '').normalize('NFKC').toLowerCase().trim();
  const nameKey = value => clean(value).replace(/[ _-]+/g, ' ');
  const validName = value => /^[a-z0-9]+(?: [a-z0-9]+)*$/.test(value) && value.length <= 12;
  const pick = list => list[Math.floor(Math.random() * list.length)];

  function shuffle(list) {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function patternSlots(settings, pool) {
    return [...settings.pattern].map(char => {
      if (char === '?' || char === '@' || char === '%') {
        const source = char === '?' ? letters : char === '@' ? vowels : consonants;
        return [...pool].filter(letter => source.includes(letter)).join('');
      }
      if (char === '#') return settings.alphabet ? [...pool].filter(letter => digits.includes(letter)).join('') : digits;
      if (char === '*' || char === '=') return pool;
      return !settings.alphabet || char === ' ' || pool.includes(char) ? char : '';
    });
  }

  function buildLayouts(settings, pool) {
    const {length, style, pattern, starts, ends, include, avoid} = settings;
    const isPattern = style === 'pattern';
    const slots = isPattern ? patternSlots(settings, pool) : Array(length).fill(pool);
    const groups = slots.map((_, index) => {
      if (style === 'mirror') return Math.min(index, length - 1 - index);
      if (isPattern && pattern[index] === '=') {
        while (pattern[index] === '=') index--;
      }
      return index;
    });
    if (isPattern) {
      // An explicit digit or space controls following repeat slots too.
      groups.forEach((group, index) => { if (group !== index) slots[index] = slots[group]; });
    }

    function at(offset) {
      const positions = [...slots];
      for (const [text, start] of [[starts, 0], [ends, length - ends.length], [include, offset]]) {
        for (let index = 0; index < text.length; index++) {
          const position = start + index;
          positions[position] = positions[position].includes(text[index]) ? text[index] : '';
        }
      }
      const domains = new Map();
      groups.forEach((group, index) => {
        const previous = domains.get(group) ?? positions[index];
        domains.set(group, [...positions[index]].filter(char => previous.includes(char) && !avoid.includes(char) &&
          (char !== ' ' || (index > 0 && index < length - 1))).join(''));
      });
      if ([...domains.values()].some(domain => !domain.length)) return null;
      return {groups, domains};
    }

    const offsets = include ? Array.from({length: length - include.length + 1}, (_, index) => index) : [0];
    return offsets.map(at).filter(Boolean);
  }

  function* combinations({groups, domains}) {
    const entries = [...domains].map(([position, domain]) => [position, shuffle(domain), BigInt(domain.length)]);
    const total = entries.reduce((product, [, , size]) => product * size, 1n);
    const random64 = (BigInt(Math.floor(Math.random() * 2 ** 32)) << 32n) + BigInt(Math.floor(Math.random() * 2 ** 32));
    const offset = random64 % total;
    // The prime stride is coprime to every position size (at most 37), so each combination appears once.
    for (let step = 0n; step < total; step++) {
      let value = (offset + 7919n * step) % total;
      const chars = [];
      for (const [position, domain, size] of entries) {
        chars[position] = domain[Number(value % size)];
        value /= size;
      }
      yield groups.map(position => chars[position]).join('');
    }
  }

  function syllables(length) {
    let output = '';
    let next = Math.random() < .75 ? consonants : vowels;
    while (output.length < length) {
      output += pick(next);
      next = next === vowels ? consonants : vowels;
    }
    return output;
  }

  function pronounceable(length) {
    if (length < 3) return syllables(length);
    let output = pick(onsets) + pick(vowels) + pick(endings);
    while (output.length < length) output += Math.random() < .5 ? pick(vowels) + pick(endings) : pick(onsets) + pick(vowels);
    return output.slice(0, length);
  }

  function compress(word, length) {
    let result = word;
    while (result.length > length && /[aeiou]/.test(result)) result = result.replace(/[aeiou]/, '');
    return result.slice(0, length);
  }

  function seedRemix(seeds, length) {
    const word = pick(seeds);
    const second = pick(seeds);
    const split = Math.max(1, Math.floor(length / 2));
    const variants = [word, compress(word, length), [...word].reverse().join(''),
      word.slice(0, split) + second.slice(-Math.max(1, length - split)),
      seeds.map(seed => seed[0]).join(''), word.replace(/[aeiou]/g, () => pick(vowels))];
    return pick(variants).slice(0, length);
  }

  function styledName(layout, settings, seeds) {
    const {length, style, numbers, spaces} = settings;
    let base;
    if (style === 'syllable') base = syllables(length);
    else if (style === 'compact') base = compress(pick(wordBank), length);
    else if (style === 'seed') base = seedRemix(seeds, length);
    else base = pronounceable(length);
    const resolved = [];
    for (const [index, domain] of layout.domains) {
      const preferred = base[index];
      if (preferred && domain.includes(preferred) && Math.random() > (numbers || spaces ? .15 : .07)) resolved[index] = preferred;
      else resolved[index] = pick(domain);
    }
    return layout.groups.map(position => resolved[position]).join('');
  }

  function search(settings, dictionary = [], skip = () => false) {
    const {length, amount, style, alphabet, numbers, spaces, rule, pattern, starts, ends, include, avoid} = settings;
    const fail = error => ({names: [], error, exhausted: false});
    if (!Number.isInteger(length) || length < 1 || length > 12) return fail('Choose an exact length from 1 to 12.');
    if ([starts, ends, include].some(text => text.length > length)) return fail('Starts with, Ends with, and Must include must each fit the selected length.');
    if ([starts, ends, include, avoid].some(text => /[^a-z0-9 ]/.test(text))) return fail('Use letters, digits, or spaces in the name filters.');
    if (alphabet && /[^a-z0-9]/.test(alphabet)) return fail('Allowed characters can contain only letters and digits.');
    if (style === 'pattern') {
      if (!pattern || !/^[a-z0-9 ?#*@%=]+$/.test(pattern) || pattern[0] === '=') return fail('Enter a valid pattern. A repeat (=) needs a character before it.');
      if (pattern.length !== length) return fail('Enter a ' + length + '-character pattern to match Exact length.');
    }
    const seeds = settings.seed.split(/[^a-z0-9]+/).filter(Boolean);
    if (style === 'seed' && !seeds.length) return fail('Enter a word or phrase to remix.');

    const allowDigits = numbers || rule === 'mixed' || rule === 'digits';
    const allowed = (rule === 'digits' ? '' : letters) + (allowDigits ? digits : '') + (spaces ? ' ' : '');
    const pool = alphabet ? [...allowed].filter(char => char === ' ' || alphabet.includes(char)).join('') : allowed;
    const layouts = buildLayouts(settings, pool);
    if (!layouts.length) return fail('These settings conflict. Try changing the pattern, allowed characters, or name filters.');

    function matches(name) {
      if (!validName(name) || name.length !== length || !name.startsWith(starts) || !name.endsWith(ends) || !name.includes(include)) return false;
      if ([...name].some(char => avoid.includes(char) || (alphabet && char !== ' ' && !pool.includes(char)))) return false;
      if (style !== 'pattern' && [...name].some(char => !pool.includes(char))) return false;
      if (rule === 'distinct') return new Set(name.replace(/ /g, '')).size === name.replace(/ /g, '').length;
      if (rule === 'mixed') return /[a-z]/.test(name) && /[0-9]/.test(name);
      if (rule === 'digits') return /^\d+$/.test(name);
      return style !== 'rare' || [...name].some(char => rareLetters.includes(char));
    }

    const names = new Set();
    const offer = name => { if (matches(name) && !skip(name)) names.add(name); };
    if (style === 'dictionary' || style === 'wom') {
      const words = shuffle([...dictionary].filter(word => word.length === length));
      for (const name of words) {
        offer(name);
        if (names.size >= amount) return {names: [...names], exhausted: false};
      }
      return {names: [...names], exhausted: true};
    }

    const structured = ['word', 'syllable', 'compact', 'seed'].includes(style);
    if (structured) {
      const attempts = Math.max(1000, amount * 60);
      for (let i = 0; i < attempts && names.size < amount; i++) offer(styledName(pick(layouts), settings, seeds));
      return {names: [...names], exhausted: false};
    }

    const iterators = shuffle(layouts).map(combinations);
    const limit = 80000;
    for (let step = 0, index = 0; iterators.length && names.size < amount && step < limit; step++) {
      index %= iterators.length;
      const next = iterators[index].next();
      if (next.done) iterators.splice(index, 1);
      else { offer(next.value); index++; }
    }
    return {names: [...names], exhausted: !iterators.length};
  }

  return {clean, nameKey, validName, search};
})();
