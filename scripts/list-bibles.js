// Lists the Bibles your API.Bible key can use.
// Usage: node --env-file=.env.local scripts/list-bibles.js
const key = process.env.API_BIBLE_KEY;
if (!key) { console.error('API_BIBLE_KEY is empty. Add it to .env.local.'); process.exit(1); }

for (const base of ['https://rest.api.bible/v1', 'https://api.scripture.api.bible/v1']) {
  const res = await fetch(`${base}/bibles?language=eng&include-full-details=false`, { headers: { 'api-key': key } });
  if (!res.ok) { console.error(`${base} -> HTTP ${res.status}`); continue; }
  const { data } = await res.json();
  console.log(`${base}: ${data.length} English Bibles`);
  for (const b of data.sort((a, b) => a.abbreviation.localeCompare(b.abbreviation)))
    console.log(`${b.abbreviation.padEnd(12)} ${b.id.padEnd(20)} ${b.name}`);
  break;
}
