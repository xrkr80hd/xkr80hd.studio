// Compare the room's words: the strongest one, the ones people share,
// the themes they group into, and what people said around them.
// Everything here is counts. No names, no emails.

const THEMES = {
  Discipline: 'discipline disciplined consistent consistency routine habit habits structure accountable accountability commitment committed commit dedication dedicated',
  Focus: 'focus focused intentional intention purpose purposeful clarity clear present attention locked',
  Growth: 'growth grow elevate level rise better improve improvement progress evolve expand learn learning build builder',
  Drive: 'hustle grind drive driven relentless hungry hunger attack aggressive execute execution action work effort push determined determination persistence persistent tenacity tenacious',
  Trust: 'trust integrity honest honesty service serve care relationships relationship loyal loyalty respect grateful gratitude humble humility kindness genuine',
  Mindset: 'mindset belief believe confidence confident faith fearless bold courage positive positivity resilience resilient patience patient joy peace balance calm',
  Results: 'results win winning dominate domination success successful prosper abundance wealth money legacy excellence elite greatness champion more',
  Leadership: 'leader leadership lead influence mentor example impact team teamwork family unity together',
};

const THEME_OF = {};
for (const [theme, words] of Object.entries(THEMES)) for (const w of words.split(' ')) THEME_OF[w] = theme;

// Common words that say nothing on their own.
const STOP = new Set('a an and are as at be been being but by can do does doing for from get getting go going had has have having he her his i if in into is it its just me more most my need not of on or our out over so some than that the their them then there these they this to too up us very was we what when where which who will with would you your yours year years want make making going been every each also because about really one day days time times people customer customers sales sell selling someone notice noticing doing different differently word'.split(' '));

// Two-word phrases that mean one thing in sales.
const PHRASES = [[/follow[\s-]*ups?/g, 'followup'], [/show(ing)?[\s-]+up/g, 'showup'], [/level[\s-]+up/g, 'levelup'], [/word[\s-]+of[\s-]+mouth/g, 'wordofmouth']];
const SHOW = { followup: 'follow-up', showup: 'show up', levelup: 'level up', wordofmouth: 'word of mouth' };

const key = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

function themeFor(word) {
  if (THEME_OF[word]) return THEME_OF[word];
  for (const end of ['ness', 'ing', 'ed', 'ly', 's']) {
    if (word.endsWith(end) && THEME_OF[word.slice(0, -end.length)]) return THEME_OF[word.slice(0, -end.length)];
  }
  return null;
}

// rows: [{ name, answers }]. Names are read only to keep them OFF the screen.
export function compareWords(rows) {
  const nameParts = new Set();
  for (const r of rows) for (const part of String(r.name || '').toLowerCase().split(/\s+/)) if (part) nameParts.add(key(part));

  const words = {};
  for (const r of rows) {
    const w = key(r.answers?.word);
    if (w) words[w] = (words[w] || 0) + 1;
  }
  const total = Object.values(words).reduce((t, n) => t + n, 0);
  const ranked = Object.entries(words).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));

  const themes = {};
  let loners = 0;
  for (const [w, n] of ranked) {
    const t = themeFor(w);
    if (!t) { loners += n; continue; }
    (themes[t] ||= { label: t, count: 0, words: [] }).count += n;
    themes[t].words.push(w);
  }

  // Words behind the words: terms used in "why" and "what will someone notice"
  // by 3 or more different people, never a word that matches anyone's name.
  const echo = {};
  for (const r of rows) {
    const seen = new Set();
    let text = `${r.answers?.why || ''} ${r.answers?.notice || ''}`.toLowerCase();
    for (const [re, to] of PHRASES) text = text.replace(re, to);
    const said = text.split(/[^a-z']+/);
    for (const raw of said) {
      const w = key(raw);
      if (w.length < 4 || STOP.has(w) || nameParts.has(w) || seen.has(w)) continue;
      seen.add(w);
      echo[w] = (echo[w] || 0) + 1;
    }
  }

  const strongestTheme = Object.values(themes).sort((x, y) => y.count - x.count)[0] || null;
  return {
    strongest: ranked[0] ? { label: ranked[0][0], count: ranked[0][1], share: total ? Math.round((100 * ranked[0][1]) / total) : 0 } : null,
    shared: ranked.filter(([, n]) => n > 1).map(([label, count]) => ({ label, count })),
    solo: ranked.filter(([, n]) => n === 1).length,
    themes: Object.values(themes).sort((x, y) => y.count - x.count || x.label.localeCompare(y.label)),
    strongestTheme: strongestTheme ? { label: strongestTheme.label, count: strongestTheme.count, share: total ? Math.round((100 * strongestTheme.count) / total) : 0 } : null,
    loners,
    echoes: Object.entries(echo).filter(([, n]) => n >= 3).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 12).map(([label, count]) => ({ label: SHOW[label] || label, count })),
  };
}
