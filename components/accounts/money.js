'use client';

import { useEffect, useState } from 'react';
import { cashAPI } from '../../lib/api';

// The accounts to choose from when money goes in or out.
export function useAccounts(enabled = true) {
  const [accounts, setAccounts] = useState([]);
  useEffect(() => {
    if (enabled) cashAPI.names().then((res) => setAccounts(res.data.data)).catch(() => {});
  }, [enabled]);
  return accounts;
}

// Fields that say through which account money went. An account in another currency also needs the amount it shows.
export function accountFields(accounts, form, currency, label = 'Paid from') {
  const chosen = accounts.find((a) => a._id === form.account);
  return [
    { name: 'account', label, wide: true, hint: accounts.length ? undefined : 'Add your bank accounts under Bank and cash to keep their balance here', options: [['', accounts.length ? 'Choose later' : 'No accounts yet'], ...accounts.map((a) => [a._id, `${a.name} (${a.currency})`])] },
    chosen && chosen.currency !== currency && { name: 'accountAmount', label: `Amount on ${chosen.name}, in ${chosen.currency}`, type: 'number', required: true, wide: true, hint: 'As it shows on the account, after conversion' },
  ].filter(Boolean);
}
