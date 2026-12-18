import { plans } from './plans.js';

// The first screen: today's date and one button per reading plan.
export function renderLanding(root, onPick) {
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  root.innerHTML = `<div class="wrap landing">
    <h1>${today}</h1>
    ${plans.map((p) => `<button class="pick-plan" data-id="${p.id}">${p.name}</button>`).join('')}
  </div>`;
  for (const b of root.querySelectorAll('.pick-plan')) b.onclick = () => onPick(b.dataset.id);
}
