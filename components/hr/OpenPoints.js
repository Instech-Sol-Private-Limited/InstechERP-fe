'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { payrollsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { errorText, formatMonth, plural } from '../../lib/people';
import { Card } from '../ui';

// What still has to be settled before the salaries of a month are right, and with whom it is. Gone once nothing is.
export default function OpenPoints({ month }) {
  const { data } = useRecords(() => payrollsAPI.openPoints(month));
  const [busy, setBusy] = useState(false);
  if (!data?.length) return null;
  const remind = async () => {
    setBusy(true);
    try {
      const { told } = (await payrollsAPI.remind(month)).data.data;
      toast.success(told ? `${plural(told, 'person', 'people')} reminded` : 'Everybody was already reminded today');
    } catch (err) {
      toast.error(errorText(err, 'Could not send the reminder'));
    }
    setBusy(false);
  };
  return (
    <Card title={`Settle first for ${formatMonth(month)}`} description="So the sheet is right the first time" action={<button type="button" disabled={busy} onClick={remind} className="btn-secondary btn-sm">Remind them</button>} flush>
      <ul className="divide-y divide-line border-t border-line">
        {data.map((p) => (
          <li key={p.key} className="px-5 py-3">
            <div className="flex justify-between gap-4"><span className="font-medium">{p.label}</span><Link href={p.href} className="link shrink-0">{p.kind === 'request' ? 'Approvals' : 'Employees'}</Link></div>
            <p className="break-words text-[13px] text-ink-3">{p.rows.slice(0, 6).map((r) => (p.kind === 'request' ? `${r.name}, with ${r.holder}` : r.name)).join(p.kind === 'request' ? '. ' : ', ')}{p.rows.length > 6 && ` and ${p.rows.length - 6} more`}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
