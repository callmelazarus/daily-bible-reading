export function planKey(date) {
  const month = date.getMonth() + 1;
  let day = date.getDate();
  if (month === 2 && day === 29) day = 28;
  return { month, day };
}

export function shiftDay(date, n) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

const pad = (n) => String(n).padStart(2, '0');

export function toIso(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromIso(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return toIso(d) === s ? d : null;
}
