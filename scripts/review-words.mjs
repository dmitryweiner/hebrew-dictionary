// The review page of a wave's words (plan of stage 2, decision 23: the user
// checks a random hundred, the rest is taken as it is). A plain Node server
// on the dev machine, never built: a card per word — headword with and
// without nikud, transliteration, part of speech, gender, root, binyan,
// senses, examples, key forms, emoji — and "хорошо" / "исправить" with a
// comment. A decision is written to data/review.tsv at once.
//
//   node scripts/review-words.mjs [--seed 1] [--count 100] [--since main]   → http://localhost:5401/
//
// The sample is the same for a seed: random words of src/data/dictionary.json
// with senses and examples; with --since, only a new wave's words — those the
// dictionary of that git ref lacks (wave 2: --since main, the release 1.0). Reads data/pictures.tsv (and hebrew-verbs'
// pictures for the verbs). data/review.tsv: id, verdict (ok | fix), comment.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

const PORT = 5401;
const root = resolve(import.meta.dirname, '..');
const { values: args } = parseArgs({
  options: { seed: { type: 'string', default: '1' }, count: { type: 'string', default: '100' }, since: { type: 'string' } },
});
const REVIEW = resolve(root, 'data/review.tsv');

const tsv = (file) =>
  existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => l && !l.startsWith('#'))
        .map((l) => l.split('\t'))
    : [];
const dictionary = JSON.parse(readFileSync(resolve(root, 'src/data/dictionary.json'), 'utf8'));
const pictures = new Map(tsv(resolve(root, 'data/pictures.tsv')).map(([id, emoji]) => [id, emoji]));
const verbPictures = existsSync(resolve(root, '../hebrew-verbs/src/data/pictures.json'))
  ? JSON.parse(readFileSync(resolve(root, '../hebrew-verbs/src/data/pictures.json'), 'utf8'))
  : {};

/** mulberry32: the same sample for the same seed. */
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const next = random(Number(args.seed));
/** The ids of the dictionary at --since: a new wave's words are the others. */
const before = new Set(
  args.since
    ? JSON.parse(
        execFileSync('git', ['show', `${args.since}:src/data/dictionary.json`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }),
      ).words.map((w) => w.id)
    : [],
);
const pool = dictionary.words.filter((w) => w.examples.length > 0 && !before.has(w.id));
for (let i = pool.length - 1; i > 0; i--) {
  const j = Math.floor(next() * (i + 1));
  [pool[i], pool[j]] = [pool[j], pool[i]];
}
const sample = pool.slice(0, Number(args.count)).toSorted((a, b) => a.rank - b.rank);

const readReview = () => new Map(tsv(REVIEW).map(([id, verdict, comment = '']) => [id, { verdict, comment }]));
function saveReview(review) {
  const lines = [
    '# id, verdict (ok | fix), comment',
    ...[...review].map(([id, r]) => [id, r.verdict, r.comment.replace(/\s+/gu, ' ')].join('\t')),
  ];
  writeFileSync(REVIEW, lines.join('\n') + '\n');
}

const esc = (s) => String(s).replace(/[&<>"]/gu, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const he = (s) => `<span class="he" lang="he" dir="rtl">${esc(s)}</span>`;
const POS = {
  noun: 'сущ.',
  verb: 'глаг.',
  adj: 'прил.',
  adv: 'нареч.',
  prep: 'предлог',
  conj: 'союз',
  pron: 'местоим.',
  num: 'числ.',
  intj: 'межд.',
  particle: 'частица',
  prefix: 'приставка',
};
const GENDER = { m: 'м. р.', f: 'ж. р.', mf: 'м. и ж. р.' };

/** "label form · label form" of the forms there are. */
const pick = (pairs) =>
  pairs
    .filter(([, form]) => form)
    .map(([label, form]) => `${label} ${he(form.nikud)}`)
    .join(' · ');

function keyForms(w) {
  const f = w.forms;
  if (!f) return '';
  if (f.kind === 'verb')
    return pick([
      ['прош.', f.past?.['3ms']],
      ['наст.', f.present?.ms],
      ['буд.', f.future?.['3ms']],
      ['повел.', f.imperative?.['2ms']],
    ]);
  if (f.kind === 'noun')
    return pick([
      ['мн.', f.pl],
      ['двойств.', f.dual],
      ['смихут', f.cons],
      ['мой', f.possSg?.['1s']],
      ['его', f.possSg?.['3ms']],
    ]);
  if (f.kind === 'adj')
    return pick([
      ['ж.', f.fs],
      ['мн.', f.mp],
      ['ж. мн.', f.fp],
    ]);
  return pick([
    ['я', f.persons['1s']],
    ['ты', f.persons['2ms']],
    ['он', f.persons['3ms']],
  ]);
}

function card(w, review) {
  const r = review.get(w.id);
  const picture = pictures.get(w.id) ?? (verbPictures[w.id]?.kind === 'emoji' ? verbPictures[w.id].emoji : '');
  const senses = w.senses.map((s) => `<li>${esc(s.ru.join(', '))}${s.note ? ` <i>(${esc(s.note)})</i>` : ''}</li>`).join('');
  const examples = w.examples.map((e) => `<li>${he(e.he)}<br>${esc(e.ru)}</li>`).join('');
  const facts = [POS[w.pos], GENDER[w.gender], w.root && `корень ${he(w.root.join('־'))}`, w.binyan].filter(Boolean).join(' · ');
  return `<article id="${esc(w.id)}" class="${r ? r.verdict : ''}">
  <header><span class="rank">№ ${w.rank}</span> <span class="emoji">${picture === 'none' ? '' : esc(picture)}</span>
    <span class="word">${he(w.lemma.nikud)}</span> ${he(w.lemma.plain)} <span class="tr">${esc(w.lemma.translit)}</span>
    ${w.dict ? `<span class="dict">(${he(w.dict.nikud)})</span>` : ''}</header>
  <p class="facts">${facts}</p>
  <ol class="senses">${senses}</ol>
  <ul class="examples">${examples}</ul>
  <p class="forms">${keyForms(w)}</p>
  <form data-id="${esc(w.id)}">
    <button name="verdict" value="ok">хорошо</button>
    <input name="comment" placeholder="что исправить" value="${esc(r?.comment ?? '')}">
    <button name="verdict" value="fix">исправить</button>
  </form>
</article>`;
}

function page() {
  const review = readReview();
  const done = sample.filter((w) => review.has(w.id)).length;
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Проверка слов</title><style>
body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:16px;background:#f4f6fb;color:#16203a}
article{background:#fff;border:1px solid #d6dcea;border-radius:10px;padding:12px 16px;margin:12px 0}
article.ok{border-color:#1d7a3a;background:#f1faf3}article.fix{border-color:#b3261e;background:#fdf1f0}
.word{font-size:1.6rem}.he{unicode-bidi:isolate}.tr,.rank,.facts,.forms{color:#56627e}.emoji{font-size:1.4rem}
form{display:flex;gap:8px;flex-wrap:wrap}input{flex:1;min-width:200px;padding:6px}button{padding:6px 12px}
</style></head><body>
<h1>Проверка слов</h1><p>Выборка ${sample.length} слов (seed ${esc(args.seed)}), проверено ${done}. Решение сохраняется сразу.</p>
${sample.map((w) => card(w, review)).join('\n')}
<script>
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const verdict = e.submitter.value;
  const comment = form.comment.value;
  if (verdict === 'fix' && !comment.trim()) { form.comment.focus(); return; }
  const r = await fetch('/review', { method: 'POST', body: JSON.stringify({ id: form.dataset.id, verdict, comment }) });
  if (r.ok) form.closest('article').className = verdict;
});
</script></body></html>`;
}

createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/review') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const { id, verdict, comment } = JSON.parse(body);
      if (!sample.some((w) => w.id === id) || !['ok', 'fix'].includes(verdict)) {
        res.writeHead(400).end();
        return;
      }
      const review = readReview();
      review.set(id, { verdict, comment: String(comment ?? '') });
      saveReview(review);
      res.writeHead(204).end();
    });
    return;
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page());
}).listen(PORT, () => console.log(`http://localhost:${PORT}/ — ${sample.length} words (seed ${args.seed})`));
