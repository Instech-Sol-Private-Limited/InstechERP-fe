import { formatMonth, shortDate } from './people';

// Names for the Accounts department's lists. The backend keeps the same keys.
export const ACCOUNT_KINDS = [['bank', 'Bank account'], ['wallet', 'Online wallet, such as Wise or Payoneer'], ['cash', 'Cash box']];
export const KIND_SHORT = { bank: 'Bank', wallet: 'Wallet', cash: 'Cash' };
export const BILL_CATEGORIES = [['software', 'Software'], ['office', 'Office'], ['marketing', 'Marketing'], ['internet', 'Internet'], ['equipment', 'Equipment'], ['tax', 'Tax'], ['travel', 'Travel'], ['utilities', 'Utilities'], ['rent', 'Rent'], ['maintenance', 'Maintenance'], ['other', 'Other']];
export const EVERY = [['week', 'Every week'], ['month', 'Every month'], ['quarter', 'Every three months'], ['year', 'Every year'], ['once', 'Once']];
export const RECORD_KINDS = { payment: 'Payment received', expense: 'Expense', salary: 'Salary', deposit: 'Tax deposit', transfer: 'Transfer', loan: 'Company loan', owner: 'Owner money' };
export const LENDER_KINDS = [['bank', 'Bank'], ['owner', 'Owner or partner'], ['person', 'Another person'], ['company', 'Another company']];
export const PROPERTY_KINDS = [['computer', 'Computer or phone'], ['furniture', 'Furniture'], ['vehicle', 'Vehicle'], ['property', 'Office or land'], ['software', 'Software bought for good'], ['deposit', 'Deposit, such as for rent'], ['other', 'Something else']];

// The backend writes days as 2026-11-05 and months as 2026-11 inside its explanations.
export const readable = (text) => String(text || '').replace(/\d{4}-\d{2}-\d{2}/g, (d) => shortDate(d)).replace(/\b\d{4}-(0[1-9]|1[0-2])\b/g, (m) => formatMonth(m));

export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const lastDayOf = (month) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).toISOString().slice(0, 10);

const cents = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
// The same sums as models/Invoice.js in the backend.
export function invoiceSums({ lines, discount, taxPercent }) {
  const sum = cents(lines.reduce((s, l) => s + cents(Number(l.quantity || 0) * Number(l.price || 0)), 0));
  const taxable = Math.max(sum - Number(discount || 0), 0);
  const tax = cents((taxable * Number(taxPercent || 0)) / 100);
  return { sum, tax, total: cents(taxable + tax) };
}
