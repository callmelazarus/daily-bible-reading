import { plans } from '../src/plans.js';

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

const allowed = new Set(
  plans.flatMap((p) => p.days.flatMap((d) => d.readings.map((r) => normalizeRef(r.ref)))),
);

export function isAllowedRef(ref) {
  if (typeof ref !== 'string' || ref.length > 100) return false;
  return allowed.has(normalizeRef(ref));
}

function code(book) {
  const c = BOOKS[book];
  if (!c) throw new Error(`Unknown book: ${book}`);
  return c;
}

// "Genesis 1:1-2:25" -> "GEN.1.1-GEN.2.25"; "Proverbs 10:5" -> "PRO.10.5"
export function toPassageId(ref) {
  const m = /^(.+?) (\d+):(\d+)(?:-(?:(.+?) )?(?:(\d+):)?(\d+)(?!:))?(?:-)?$/.exec(normalizeRef(ref));
  if (!m) throw new Error(`Cannot parse reference: ${ref}`);
  const [, book, ch, vs, endBook, endCh, endVs] = m;
  const start = `${code(book)}.${ch}.${vs}`;
  if (endVs === undefined) return start;
  return `${start}-${code(endBook || book)}.${endCh || ch}.${endVs}`;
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
