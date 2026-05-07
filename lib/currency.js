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

export function formatMoney(amount, currency = 'USD', compact = false) {
  const symbol = currency === 'PKR' ? 'Rs' : '$';
  const digits = currency === 'PKR' ? 0 : 2;
  const value = Number(amount || 0);
  return `${symbol} ${value.toLocaleString(undefined, { minimumFractionDigits: compact ? 0 : digits, maximumFractionDigits: digits })}`;
}

export function moneyPair(amount, currency = 'USD', rate = DEFAULT_USD_TO_PKR) {
  const cur = normalizeCurrency(currency);
  const usd = toUSD(amount, cur, rate);
  const pkr = toPKR(amount, cur, rate);
  return cur === 'USD'
    ? `${formatMoney(amount, 'USD')} / ${formatMoney(pkr, 'PKR')}`
    : `${formatMoney(amount, 'PKR')} / ${formatMoney(usd, 'USD')}`;
}

export function displayMoney(amount, currency = 'USD', rate = DEFAULT_USD_TO_PKR, view = 'dual') {
  const cur = normalizeCurrency(currency);
  if (view === 'USD') return formatMoney(toUSD(amount, cur, rate), 'USD');
  if (view === 'PKR') return formatMoney(toPKR(amount, cur, rate), 'PKR');
  return moneyPair(amount, cur, rate);
}

export function dualFromUSD(usdAmount, rate = DEFAULT_USD_TO_PKR) {
  return `${formatMoney(usdAmount, 'USD')} / ${formatMoney(toPKR(usdAmount, 'USD', rate), 'PKR')}`;
}

export function displayFromUSD(usdAmount, rate = DEFAULT_USD_TO_PKR, view = 'dual') {
  if (view === 'USD') return formatMoney(usdAmount, 'USD');
  if (view === 'PKR') return formatMoney(toPKR(usdAmount, 'USD', rate), 'PKR');
  return dualFromUSD(usdAmount, rate);
}
