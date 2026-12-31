import { isValidElement } from 'react';
import { statusLabel } from './people';

// What a cell says, read from what it draws. A person, a status and a progress bar say it in a property.
export function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (!isValidElement(node)) return '';
  const { children, name, status, value, project } = node.props;
  if (children !== undefined && children !== null) return textOf(children);
  if (typeof node.type === 'string') return '';
  if (status) return statusLabel(status);
  return String(name ?? value ?? project?.health ?? '');
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DATE = /\b(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?: (\d{4}))?(?:,? (\d{2}):(\d{2}))?/i;
const MONTH = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{4})/i;
const NUMBER = /^(-|−)?\s*(Rs|PKR|\$|USD)?\.?\s*(-|−)?([\d,]+(?:\.\d+)?)/i;
const monthOf = (name) => MONTHS.indexOf(name.slice(0, 3).toLowerCase());

// A date without a year is the one closest to today.
function dateOf(text) {
  const m = text.match(DATE);
  if (!m) {
    const month = text.match(MONTH);
    return month && Date.UTC(Number(month[2]), monthOf(month[1]), 1);
  }
  const at = (year) => Date.UTC(year, monthOf(m[2]), Number(m[1]), Number(m[4] || 0), Number(m[5] || 0));
  if (m[3]) return at(Number(m[3]));
  const now = Date.now();
  const year = new Date().getFullYear();
  return [year - 1, year, year + 1].map(at).sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0];
}

// A column is dates, numbers or words: whatever all of its filled cells are.
function readerFor(texts) {
  if (texts.every((t) => dateOf(t) !== null)) return dateOf;
  if (texts.every((t) => NUMBER.test(t))) {
    return (t) => {
      const [, a, currency, b, digits] = t.match(NUMBER);
      // Dollars and rupees can't be compared, so each stays with its own.
      return (a || b ? -1 : 1) * Number(digits.replace(/,/g, '')) + (/\$|USD/i.test(currency || '') && texts.some((x) => /^\W*(Rs|PKR)/i.test(x)) ? 1e12 : 0);
    };
  }
  return null;
}

const words = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const isEmpty = (t) => !t || t === '—';

// Empty cells stay at the end in both directions, and equal ones keep the order they came in.
export function sortRows(rows, column, down) {
  const cells = rows.map((row, at) => ({ row, at, text: textOf(column.cell(row)).trim() }));
  const filled = cells.filter((c) => !isEmpty(c.text));
  const read = readerFor(filled.map((c) => c.text));
  filled.forEach((c) => { c.value = read ? read(c.text) : c.text; });
  const compare = read ? (a, b) => a.value - b.value : (a, b) => words.compare(a.value, b.value);
  filled.sort((a, b) => (down ? compare(b, a) : compare(a, b)) || a.at - b.at);
  return [...filled, ...cells.filter((c) => isEmpty(c.text))].map((c) => c.row);
}
