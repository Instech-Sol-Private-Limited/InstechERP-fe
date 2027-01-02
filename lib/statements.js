// Reads the statement of a bank: which column is which, and what its dates and amounts mean.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n) => String(n).padStart(2, '0');
const cents = (n) => Math.round(n * 100) / 100;

// 05/12/2026, 05-Dec-26, 5 December 2026 and 2026-12-05 are all the fifth of December. '' when it is no date.
export function readDate(value) {
  const text = String(value ?? '').trim().replace(/(\d)(st|nd|rd|th)\b/gi, '$1');
  const iso = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/);
  const typed = text.match(/^(\d{1,2})[-/. ]+([a-z]{3,9}|\d{1,2})[-/., ]+(\d{4}|\d{2})(?!\d)/i);
  const named = text.match(/^([a-z]{3,9})[-. ]+(\d{1,2})[-, ]+(\d{4})(?!\d)/i);
  const parts = iso ? [iso[1], iso[2], iso[3]] : typed ? [typed[3], typed[2], typed[1]] : named && [named[3], named[1], named[2]];
  if (!parts) return '';
  const year = Number(parts[0].length === 2 ? `20${parts[0]}` : parts[0]);
  const month = /\d/.test(parts[1]) ? Number(parts[1]) : MONTHS.indexOf(parts[1].slice(0, 3).toLowerCase()) + 1;
  const date = new Date(Date.UTC(year, month - 1, Number(parts[2])));
  const key = `${year}-${pad(month)}-${pad(Number(parts[2]))}`;
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === key ? key : '';
}

// 1,25,000.00 and Rs 1,500 and (500.00) and 500- and "500.00 Dr". Dr is money out. null when it is no amount.
export function readAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? cents(value) : null;
  let text = String(value ?? '').trim().replace(/[\u2212\u2013]/g, '-');
  const side = text.match(/\b(dr|cr)\.?$|^(dr|cr)\b\.?|\d(dr|cr)\.?$/i);
  const word = side && (side[1] || side[2] || side[3]).toLowerCase();
  text = text.replace(/(dr|cr)\.?$|^(dr|cr)\b\.?/i, '').replace(/(rs\.?|pkr|usd|us\$|\$)/gi, '').replace(/[,\s\u00a0]/g, '');
  const below = /^\(.*\)$|^-|-$/.test(text);
  text = text.replace(/[()+-]/g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) return null;
  const amount = cents(Number(text));
  return word ? (word === 'dr' ? -amount : amount) : below ? -amount : amount;
}

// The names banks give their columns. The first that fits wins.
const HEADINGS = {
  day: [/^(transaction|trans|txn|tran|posting|post|booking)\.? ?date/, /^date/, /^value date/, /date|^day$/],
  text: [/^(description|particulars?|narration|details?|transaction details?|remarks?)/, /descri|particular|narrat|detail|remark|memo|payee/, /^(transaction|type|reference)$/],
  out: [/^(debit|withdrawals?|money out|paid out|payments?|dr)\b/, /debit|withdraw|money out|paid out/],
  in: [/^(credit|deposits?|money in|paid in|receipts?|cr)\b/, /credit|deposit|money in|paid in/],
  amount: [/^(transaction |txn )?amount/, /amount|^value$/],
  side: [/^(dr ?\/? ?cr|cr ?\/? ?dr|debit ?\/? ?credit|credit ?\/? ?debit|d ?\/ ?c|type|transaction type|direction)\b/],
  balance: [/^(running |available |closing |ledger )?balance/, /balance/],
};
const plain = (text) => String(text ?? '').toLowerCase().replace(/[_\s]+/g, ' ').trim();
const SIDES = /^(d|dr|debit|withdrawal|out|c|cr|credit|deposit|in)\.?$/i;

// { day: 0, text: 2, out: 3, ... } with -1 for a column that is not there.
export function guessColumns(headings, rows = []) {
  const names = headings.map(plain);
  const used = new Set();
  const find = (key, fits = () => true) => {
    for (const pattern of HEADINGS[key]) {
      const at = names.findIndex((name, i) => name && !used.has(i) && pattern.test(name) && fits(i));
      if (at >= 0) { used.add(at); return at; }
    }
    return -1;
  };
  // "Debit/Credit" holds a word, not an amount.
  const side = find('side', (i) => { const cells = rows.slice(0, 50).map((r) => String(r[i] ?? '').trim()).filter(Boolean); return cells.length > 0 && cells.every((c) => SIDES.test(c)); });
  const columns = { day: find('day'), balance: find('balance'), out: find('out'), in: find('in') };
  const split = columns.out >= 0 && columns.in >= 0;
  if (!split) { used.delete(columns.out); used.delete(columns.in); Object.assign(columns, { out: -1, in: -1 }); }
  return { ...columns, amount: split ? -1 : find('amount'), side: split ? -1 : side, text: find('text') };
}

// The days of a statement: from its first to its last row, or longer when the file says so above the headings.
export function daysOf(rows, period = [], today = '') {
  const days = rows.map((r) => r.day).sort();
  if (!days.length) return { from: '', until: '' };
  const [first, last] = [days[0], days[days.length - 1]];
  const fits = period.length > 1 && period[0] <= first && last <= period[period.length - 1];
  return fits ? { from: period[0], until: [period[period.length - 1], today || last].sort()[0] } : { from: first, until: last };
}

// A statement often starts with the name of the account holder and the period. The headings come after that.
export function openStatement({ headers, rows }) {
  const all = [headers, ...rows];
  const width = Math.max(...all.slice(0, 200).map((r) => r.length));
  const score = (row) => { const c = guessColumns(row.map((v) => (typeof v === 'number' || String(v).length > 40 ? '' : v))); return c.day >= 0 ? Object.values(c).filter((i) => i >= 0).length : 0; };
  let [at, best] = [-1, 2];
  all.slice(0, 60).forEach((row, i) => { const points = score(row); if (points > best) [at, best] = [i, points]; });
  const names = Array.from({ length: width }, (_, i) => String((at >= 0 && all[at][i]) || '').replace(/\s+/g, ' ').trim() || `Column ${i + 1}`);
  const period = all.slice(0, Math.max(at, 0)).flatMap((row) => row.flatMap((c) => (String(c).match(/\d{1,4}[-/. ](\d{1,2}|[a-z]{3,9})[-/., ]+\d{2,4}/gi) || []).map(readDate))).filter(Boolean).sort();
  return { headings: names, rows: all.slice(at + 1), period };
}

// What was chosen for this account last time, as long as the file still has those headings.
export function rememberedColumns(headings, saved) {
  if (!saved?.day) return null;
  const columns = Object.fromEntries(['day', 'text', 'out', 'in', 'amount', 'side', 'balance'].map((k) => [k, saved[k] ? headings.findIndex((h) => plain(h) === plain(saved[k])) : -1]));
  return Object.entries(columns).every(([k, at]) => at >= 0 || !saved[k]) ? columns : null;
}
export const namesOf = (headings, columns) => Object.fromEntries(Object.entries(columns).map(([k, at]) => [k, at >= 0 ? headings[at] : '']));

// The rows that are movements: { rows: [{ day, text, amount, balance }], left, wrong }. `left` are rows with an amount
// but without a date, and `wrong` counts where the balance does not follow from the amount.
export function readRows(rows, columns) {
  const cell = (row, key) => (columns[key] >= 0 ? row[columns[key]] : '');
  const found = [];
  const left = [];
  let last = '';
  for (const row of rows) {
    const text = String(cell(row, 'text') ?? '').replace(/\s+/g, ' ').trim();
    const day = readDate(cell(row, 'day'));
    let amount;
    if (columns.amount >= 0) {
      amount = readAmount(cell(row, 'amount'));
      const side = String(cell(row, 'side') ?? '').trim();
      if (amount !== null && SIDES.test(side)) amount = /^(d|w|o)/i.test(side) ? -Math.abs(amount) : Math.abs(amount);
    } else {
      // A minus in a column of its own says the same twice.
      const [out, into] = [readAmount(cell(row, 'out')), readAmount(cell(row, 'in'))];
      amount = out === null && into === null ? null : cents(Math.abs(into || 0) - Math.abs(out || 0));
    }
    const words = row.map((c) => String(c ?? '').trim()).filter(Boolean);
    if (!words.length) continue;
    if (day && amount) { found.push({ day, text, amount, balance: readAmount(cell(row, 'balance')) }); last = day; } else if (!day && amount && !/total|balance/i.test(words.join(' '))) left.push(words.join(' ').slice(0, 120));
    // A long text goes on in the next row at some banks.
    else if (!day && amount === null && text && last && found.length && !/total|balance|page|statement/i.test(text)) { const before = found[found.length - 1]; before.text = `${before.text} ${text}`.slice(0, 300); }
  }
  const follows = (list) => list.slice(1).filter((r, i) => r.balance !== null && list[i].balance !== null && cents(list[i].balance + r.amount) !== cents(r.balance)).length;
  const wrong = Math.min(follows(found), follows([...found].reverse()));
  return { rows: found, left, wrong };
}

// Headings that were guessed the wrong way around show in the balance.
export function turnedAround(rows, columns) {
  if (columns.balance < 0) return false;
  const now = readRows(rows, columns);
  if (now.rows.length < 3 || now.wrong < now.rows.length / 2) return false;
  const turned = now.rows.map((r) => ({ ...r, amount: -r.amount }));
  const follows = (list) => list.slice(1).filter((r, i) => r.balance !== null && cents((list[i].balance ?? NaN) + r.amount) === cents(r.balance)).length;
  return Math.max(follows(turned), follows([...turned].reverse())) > (now.rows.length - 1) * 0.9;
}
