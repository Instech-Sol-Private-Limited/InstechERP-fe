export const SUPPORTED_CURRENCIES = ['USD', 'PKR'];
export const DEFAULT_USD_TO_PKR = 280;

export function normalizeCurrency(currency, fallback = 'USD') {
  return SUPPORTED_CURRENCIES.includes(currency) ? currency : fallback;
}

export function toPKR(amount, currency = 'USD', rate = DEFAULT_USD_TO_PKR) {
  const value = Number(amount || 0);
  return normalizeCurrency(currency) === 'PKR' ? value : value * Number(rate || DEFAULT_USD_TO_PKR);
}

export function toUSD(amount, currency = 'USD', rate = DEFAULT_USD_TO_PKR) {
  const value = Number(amount || 0);
  return normalizeCurrency(currency) === 'USD' ? value : value / Number(rate || DEFAULT_USD_TO_PKR);
}

export function formatMoney(amount, currency = 'USD', round = false) {
  const value = Number(amount || 0);
  const digits = currency === 'PKR' || round ? 0 : 2;
  const text = Math.abs(value).toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${value < 0 ? '-' : ''}${currency === 'PKR' ? 'Rs ' : '$'}${text}`;
}

// The figure to show first and, when both currencies are on, the one to show under it.
export function moneyParts(amount, currency = 'USD', rate = DEFAULT_USD_TO_PKR, view = 'own', round = false) {
  const cur = normalizeCurrency(currency);
  const inUSD = formatMoney(toUSD(amount, cur, rate), 'USD', round);
  const inPKR = formatMoney(toPKR(amount, cur, rate), 'PKR');
  if (view === 'USD') return [inUSD];
  if (view === 'PKR') return [inPKR];
  if (view === 'own') return [cur === 'USD' ? inUSD : inPKR];
  return cur === 'USD' ? [inUSD, inPKR] : [inPKR, inUSD];
}

export function displayMoney(amount, currency = 'USD', rate = DEFAULT_USD_TO_PKR, view = 'own') {
  return moneyParts(amount, currency, rate, view).join(' / ');
}
