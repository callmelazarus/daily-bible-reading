import { plans } from './plans.js';
import { verseFor } from './verses.js';
import { TRANSLATIONS, DEFAULT_TRANSLATION } from '../lib/bible.js';

// The first screen: the app title, the verse of the day and one button per reading plan.
// `seen` keeps fetched verses so that returning to this screen does not request them again.
export function renderLanding(root, onPick, { fetchPassage, seen }) {
  const now = new Date();
  root.innerHTML = `<div class="wrap landing">
    <h1>My Daily Bread</h1>
    <figure class="votd" hidden><blockquote class="votd-text"></blockquote><figcaption class="votd-ref"></figcaption></figure>
    ${plans.map((p) => `<button class="pick-plan" data-id="${p.id}">${p.name}</button>`).join('')}
    <div class="votd-cr"></div>
  </div>`;
  for (const b of root.querySelectorAll('.pick-plan')) b.onclick = () => onPick(b.dataset.id);
  showVerse(root.querySelector('.votd'), verseFor(now), fetchPassage, seen);
}

async function showVerse(box, ref, fetchPassage, seen) {
  const saved = localStorage.getItem('translation');
  const translation = saved in TRANSLATIONS ? saved : DEFAULT_TRANSLATION;
  const key = `${translation} ${ref}`;
  if (!seen.has(key)) seen.set(key, (async () => fetchPassage(ref, translation))());
  try {
    const data = await seen.get(key);
    box.querySelector('.votd-text').innerHTML = data.parts[0].html;
    box.querySelector('.votd-ref').textContent = `${ref} · ${translation.toUpperCase()}`;
    box.parentElement.querySelector('.votd-cr').textContent = data.copyright;
    box.hidden = false;
  } catch {
    seen.delete(key); // the verse is a nicety: stay quiet and try again next time
  }
}
