import { normalizeRef } from '../lib/bible.js';

// cont: { part, from } asks for the rest of one part of a reading, starting at verse id `from`.
export async function fetchPassage(ref, translation, signal, cont) {
  const q = encodeURIComponent(normalizeRef(ref));
  let url = `/api/passage?q=${q}&t=${encodeURIComponent(translation)}`;
  if (cont) url += `&part=${cont.part}&from=${encodeURIComponent(cont.from)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    let msg = 'Could not load this passage.';
    try { msg = (await res.json()).error || msg; } catch {}
    throw new Error(msg);
  }
  return res.json();
}
