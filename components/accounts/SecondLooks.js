'use client';

import { useState } from 'react';
import { Link2, Trash2 } from 'lucide-react';
import { billsAPI, expensesAPI } from '../../lib/api';
import { formatMoney } from '../../lib/currency';
import { shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { DataTable, Empty, IconButton } from '../ui';

// Bills and expenses that may be wrong. Each one goes away when it is put right, or when somebody says it is right.
export default function SecondLooks({ rows, busy, run }) {
  const confirm = useConfirm();
  const [linking, setLinking] = useState(null);
  const remove = async (e) => {
    if (await confirm({ title: `Delete ${e.title}?`, body: `${formatMoney(e.amount, e.currency)}${e.vendor ? ` from ${e.vendor}` : ''}, ${shortDate(e.date)}. ${e.status === 'paid' ? 'It is marked as paid, so only delete it if this money never went out.' : 'Only for a bill entered by mistake.'}` })) run(() => expensesAPI.delete(e._id), 'Deleted');
  };
  return (
    <>
      {linking && (
        <RecordForm
          title="Add the receipt"
          description={linking.title}
          submitLabel="Save"
          initial={{ link: '' }}
          onClose={() => setLinking(null)}
          onSave={async (form) => { await expensesAPI.update(linking._id, form); run(async () => {}, 'Receipt added'); }}
          sections={[{ fields: [{ name: 'link', label: 'Link to the receipt or bill', type: 'url', required: true, wide: true, maxLength: 500, placeholder: 'https://', hint: 'Where the file is kept, such as Google Drive' }] }]}
        />
      )}
      <DataTable
        label="Worth a second look"
        rows={rows}
        columns={[
          { label: 'Bill or expense', cell: (e) => <span className="block min-w-0"><span className="block break-words font-medium">{e.title}</span><span className="block break-words text-[13px] text-ink-3">{[e.vendor, e.status === 'paid' ? 'paid' : 'not paid yet'].filter(Boolean).join(', ')}</span></span> },
          { label: 'Why', full: true, cell: (e) => <span className="block max-w-md space-y-0.5">{e.reasons.map((r) => <span key={r} className="block break-words text-ink">{r}</span>)}</span> },
          { label: 'Date', cell: (e) => <span className="whitespace-nowrap">{shortDate(e.date)}</span> },
          { label: 'Amount', right: true, cell: (e) => <span className="whitespace-nowrap font-medium text-ink">{formatMoney(e.amount, e.currency)}</span> },
        ]}
        actions={(e) => (
          <>
            <button type="button" disabled={busy} onClick={() => run(() => billsAPI.right(e._id), 'It will not be shown here again')} className="btn-secondary btn-sm">This is right</button>
            {!e.link && <IconButton icon={Link2} label={`Add the receipt of ${e.title}`} onClick={() => setLinking(e)} />}
            <IconButton icon={Trash2} label={`Delete ${e.title}`} disabled={busy} onClick={() => remove(e)} />
          </>
        )}
        empty={<Empty title="Nothing waits for a second look">Likely doubles, unusual amounts, wrong dates and large amounts without a receipt show up here.</Empty>}
      />
    </>
  );
}
