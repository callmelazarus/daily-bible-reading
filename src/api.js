import { normalizeRef } from '../lib/esv.js';

export async function fetchPassage(ref, signal) {
  const res = await fetch(`/api/passage?q=${encodeURIComponent(normalizeRef(ref))}`, { signal });
  if (!res.ok) {
    let msg = 'Could not load this passage.';
    try { msg = (await res.json()).error || msg; } catch {}
    throw new Error(msg);
  }
  return res.json();
}
