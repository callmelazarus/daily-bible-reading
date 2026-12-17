import { normalizeRef } from '../lib/bible.js';

export async function fetchPassage(ref, translation, signal) {
  const q = encodeURIComponent(normalizeRef(ref));
  const res = await fetch(`/api/passage?q=${q}&t=${encodeURIComponent(translation)}`, { signal });
  if (!res.ok) {
    let msg = 'Could not load this passage.';
    try { msg = (await res.json()).error || msg; } catch {}
    throw new Error(msg);
  }
  return res.json();
}
