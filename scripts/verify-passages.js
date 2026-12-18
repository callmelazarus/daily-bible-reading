// Live check of /api/passage against API.Bible (uses a handful of your monthly calls, max 40).
// Usage: node --env-file=.env.local scripts/verify-passages.js
import handler from '../api/passage.js';

if (!process.env.API_BIBLE_KEY) { console.error('API_BIBLE_KEY is empty. Add it to .env.local.'); process.exit(1); }

const MAX_CALLS = 40;
let calls = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = (...args) => {
  if (++calls > MAX_CALLS) { console.error(`Stopping: more than ${MAX_CALLS} calls.`); process.exit(1); }
  return realFetch(...args);
};

async function call(query) {
  const res = { statusCode: 0, body: null, setHeader() {} };
  res.status = (c) => ((res.statusCode = c), res);
  res.json = (b) => ((res.body = b), res);
  await handler({ query }, res);
  return res;
}

// Calls the handler and follows Continue until nothing is left. Returns a one-line summary.
async function check(label, query) {
  const before = calls;
  const first = await call(query);
  if (first.statusCode !== 200) return `FAIL ${label}: HTTP ${first.statusCode} ${first.body?.error ?? ''}`;
  let continues = 0;
  for (const [i, part] of first.body.parts.entries()) {
    let next = part.next;
    while (next) {
      const more = await call({ ...query, part: String(i), from: next });
      if (more.statusCode !== 200) return `FAIL ${label}: continue HTTP ${more.statusCode}`;
      continues++;
      next = more.body.parts[0].next;
      if (continues > 5) return `FAIL ${label}: too many continues`;
    }
  }
  const empty = first.body.parts.filter((p) => !p.html).length;
  return `${empty ? 'WARN' : 'ok  '} ${label}: ${first.body.parts.length} part(s), ${continues} continue(s), ${calls - before} call(s)${empty ? `, ${empty} empty` : ''}`;
}

// Forces a Continue request (the real plans may never reach 200 verses) to prove the from-to-end URL works.
async function checkForced(label, query, from) {
  const before = calls;
  const res = await call({ ...query, part: '0', from });
  const p = res.body?.parts?.[0];
  if (res.statusCode !== 200 || !p?.html) return `FAIL ${label}: HTTP ${res.statusCode}, ${p ? 'empty' : 'no part'}`;
  return `ok   ${label}: continued from ${from}, ${calls - before} call(s)`;
}

const lines = [
  await check('One Year verse range, NIV  (Genesis 1:1-2:25)', { q: 'Genesis 1:1-2:25', t: 'niv' }),
  await check('Chapter range, NIV         (Genesis 1-3)', { q: 'Genesis 1-3', t: 'niv' }),
  await check('Chapter range, NLT         (Genesis 1-3)', { q: 'Genesis 1-3', t: 'nlt' }),
  await check('Single chapter, NIV        (Psalm 20)', { q: 'Psalm 20', t: 'niv' }),
  await check('Bare book, NIV             (Obadiah)', { q: 'Obadiah', t: 'niv' }),
  await check('List reading, NIV          (Psalm 43-45, 49, 84-85, 87)', { q: 'Psalm 43-45, 49, 84-85, 87', t: 'niv' }),
  await check('Cross-book range, NIV      (Numbers 36:1-Deut 1:46)', { q: 'Numbers 36:1-Deut 1:46', t: 'niv' }),
  await checkForced('Forced continue, chapter-level end (Genesis 1-3)', { q: 'Genesis 1-3', t: 'niv' }, 'GEN.1.5'),
  await checkForced('Forced continue, list part 0 (Psalm 43-45, ...)', { q: 'Psalm 43-45, 49, 84-85, 87', t: 'niv' }, 'PSA.43.5'),
];
console.log(lines.join('\n'));
console.log(`Total API.Bible calls used: ${calls}`);
process.exit(lines.some((l) => l.startsWith('FAIL')) ? 1 : 0);
