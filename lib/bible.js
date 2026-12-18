import { plans } from '../src/plans.js';
import { verses } from '../src/verses.js';

export const TRANSLATIONS = {
  niv: { bibleId: '78a9f6124f344018-01', name: 'New International Version' },
  nlt: { bibleId: 'd6e14a625393b4da-01', name: 'New Living Translation' },
};
export const DEFAULT_TRANSLATION = 'niv';

const BOOKS = {
  Genesis: 'GEN', Exodus: 'EXO', Leviticus: 'LEV', Numbers: 'NUM', Deuteronomy: 'DEU', Deut: 'DEU',
  Joshua: 'JOS', Judges: 'JDG', Ruth: 'RUT', '1 Samuel': '1SA', '2 Samuel': '2SA', '1 Kings': '1KI',
  '2 Kings': '2KI', '1 Chronicles': '1CH', '2 Chronicles': '2CH', Ezra: 'EZR', Nehemiah: 'NEH',
  Esther: 'EST', Job: 'JOB', Psalm: 'PSA', Proverbs: 'PRO', Ecclesiastes: 'ECC', 'Song of Solomon': 'SNG',
  Isaiah: 'ISA', Jeremiah: 'JER', Lamentations: 'LAM', Ezekiel: 'EZK', Daniel: 'DAN', Hosea: 'HOS',
  Joel: 'JOL', Amos: 'AMO', Obadiah: 'OBA', Jonah: 'JON', Micah: 'MIC', Nahum: 'NAM', Habakkuk: 'HAB',
  Zephaniah: 'ZEP', Haggai: 'HAG', Zechariah: 'ZEC', Malachi: 'MAL', Matthew: 'MAT', Mark: 'MRK',
  Luke: 'LUK', John: 'JHN', Acts: 'ACT', Romans: 'ROM', '1 Corinthians': '1CO', '2 Corinthians': '2CO',
  Galatians: 'GAL', Ephesians: 'EPH', Philippians: 'PHP', Colossians: 'COL', '1 Thessalonians': '1TH',
  '2 Thessalonians': '2TH', '1 Timothy': '1TI', '2 Timothy': '2TI', Titus: 'TIT', Philemon: 'PHM',
  Hebrews: 'HEB', James: 'JAS', '1 Peter': '1PE', '2 Peter': '2PE', '1 John': '1JN', '2 John': '2JN',
  '3 John': '3JN', Jude: 'JUD', Revelation: 'REV',
};

export function normalizeRef(ref) {
  return String(ref).trim().replace(/\s+/g, ' ').replace(/\s*[-–]\s*/g, '-');
}

const dailyVerses = new Set(verses.map(normalizeRef));
const allowed = new Set([
  ...plans.flatMap((p) => p.days.flatMap((d) => d.readings.map((r) => normalizeRef(r.ref)))),
  ...dailyVerses,
]);

export const isDailyVerse = (ref) => dailyVerses.has(ref);

export function isAllowedRef(ref) {
  if (typeof ref !== 'string' || ref.length > 100) return false;
  return allowed.has(normalizeRef(ref));
}

function code(book) {
  const c = BOOKS[book];
  if (!c) throw new Error(`Unknown book: ${book}`);
  return c;
}

const BOOK_ORDER = [...new Set(Object.values(BOOKS))];
const SINGLE_CHAPTER = new Set(['Obadiah', 'Jude', '2 John', '3 John', 'Philemon']);
const BOOK_ALT = Object.keys(BOOKS).sort((a, b) => b.length - a.length).join('|');
const BOOK_START = new RegExp(`^(${BOOK_ALT})(?: (.+))?$`);

function onePart(book, part) {
  const c = code(book);
  let m;
  if ((m = /^(\d+):(\d+)-(\d+):(\d+)$/.exec(part))) return { id: `${c}.${m[1]}.${m[2]}-${c}.${m[3]}.${m[4]}`, end: `${c}.${m[3]}.${m[4]}` };
  if ((m = /^(\d+):(\d+)-(\d+)$/.exec(part))) return { id: `${c}.${m[1]}.${m[2]}-${c}.${m[1]}.${m[3]}`, end: `${c}.${m[1]}.${m[3]}` };
  if ((m = /^(\d+):(\d+)$/.exec(part))) return { id: `${c}.${m[1]}.${m[2]}`, end: `${c}.${m[1]}.${m[2]}` };
  if ((m = /^(\d+)-(\d+)$/.exec(part))) return { id: `${c}.${m[1]}-${c}.${m[2]}`, end: `${c}.${m[2]}` };
  if ((m = /^(\d+)$/.exec(part))) return { id: `${c}.${m[1]}`, end: `${c}.${m[1]}` };
  throw new Error(`Cannot parse reference part: ${book} ${part}`);
}

// "Psalm 7, 27" -> [{ ref: "Psalm 7", id: "PSA.7", end: "PSA.7" }, { ref: "Psalm 27", ... }]
export function toRanges(ref) {
  const text = normalizeRef(ref);
  const m = BOOK_START.exec(text);
  if (!m) throw new Error(`Cannot parse reference: ${ref}`);
  const [, book, rest] = m;
  if (rest === undefined) {
    if (!SINGLE_CHAPTER.has(book)) throw new Error(`Missing chapter: ${ref}`);
    return [{ ref: text, id: `${code(book)}.1`, end: `${code(book)}.1` }];
  }
  const cross = /^(\d+):(\d+)-(.+?) (\d+):(\d+)$/.exec(rest);
  if (cross && BOOKS[cross[3]]) {
    const end = `${code(cross[3])}.${cross[4]}.${cross[5]}`;
    return [{ ref: text, id: `${code(book)}.${cross[1]}.${cross[2]}-${end}`, end }];
  }
  const parts = rest.split(',').map((p) => p.trim());
  return parts.map((p) => ({ ref: parts.length === 1 ? text : `${book} ${p}`, ...onePart(book, p) }));
}

const parseId = (id) => {
  const m = /^([1-3A-Z]{3})\.(\d+)(?:\.(\d+))?$/.exec(id);
  return m && { book: BOOK_ORDER.indexOf(m[1]), chapter: +m[2], verse: m[3] === undefined ? undefined : +m[3] };
};
const cmp = (a, b) => a.book - b.book || a.chapter - b.chapter || a.verse - b.verse;

// One verse, one spelling (no leading zeros) and a verse cap, so a continue request can't be written
// in endless equivalent ways that each miss the cache and cost an API call.
const MAX_VERSE = 200;

export function isFromInRange(from, range) {
  const f = /^[1-3A-Z]{3}\.[1-9]\d*\.[1-9]\d*$/.test(from) ? parseId(from) : null;
  const start = parseId(range.id.split('-')[0]);
  const end = parseId(range.end);
  if (!f || f.book < 0 || !start || !end) return false;
  const lo = { ...start, verse: start.verse ?? 1 };
  const hi = { ...end, verse: end.verse ?? MAX_VERSE };
  return cmp(f, lo) >= 0 && cmp(f, hi) <= 0;
}

export function nextVerseId(lastId) {
  const m = /^(.+)\.(\d+)$/.exec(lastId);
  return `${m[1]}.${+m[2] + 1}`;
}

export function buildPassageUrl(bibleId, passageId) {
  const p = new URLSearchParams({
    'content-type': 'html',
    'include-notes': 'false',
    'include-titles': 'true',
    'include-chapter-numbers': 'false',
    'include-verse-numbers': 'true',
    'include-verse-spans': 'false',
  });
  return `https://rest.api.bible/v1/bibles/${bibleId}/passages/${passageId}?${p}`;
}
