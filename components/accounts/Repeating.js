'use client';

import { useCallback, useState } from 'react';
import { Pause, Play, Trash2 } from 'lucide-react';
import { repeatsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { formatMoney } from '../../lib/currency';
import { localToday, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, DataTable, Empty, IconButton, LoadError, Loading } from '../ui';

const EVERY = [[1, 'Every month'], [3, 'Every 3 months'], [6, 'Every 6 months'], [12, 'Every year']];
const WORDS = {
  bill: { hint: 'The ERP enters the next one by itself, with the same details', what: 'Hosting, rent, internet and software. Choose “Comes back” when you add or edit a bill, and the ERP enters the next one on its day.' },
  invoice: { hint: 'The ERP prepares the next one as a draft. You check and send it', what: 'For monthly work and support. Choose “Comes back” on a draft, and the ERP prepares the next one on its day. You check and send it.' },
};

// For the form of a bill or an invoice that does not repeat yet.
export const repeatField = (kind) => ({ name: 'repeats', label: 'Comes back', wide: true, options: [['', 'No, only this once'], ...EVERY], hint: WORDS[kind].hint });

// What the ERP makes again by itself, and when.
export default function Repeating({ kind }) {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(useCallback(() => repeatsAPI.list(kind), [kind]));
  const [editing, setEditing] = useState(null);
  if (failed) return <LoadError what="what repeats" onRetry={load} />;
  if (!data) return <Loading />;
  const pause = (r) => run(() => repeatsAPI.update(r._id, { paused: !r.paused }), r.paused ? 'It goes on' : 'Paused');
  const remove = async (r) => {
    if (await confirm({ title: `Stop repeating ${r.name}?`, body: 'No more will be made. Those that are there already stay.', action: 'Stop it' })) run(() => repeatsAPI.delete(r._id), 'It does not repeat any more');
  };
  return (
    <>
      {editing && (
        <RecordForm
          title={editing.name}
          description="To change the amount or the text, change the latest one. The next is a copy of it"
          submitLabel="Save changes"
          initial={{ everyMonths: editing.everyMonths, nextOn: editing.nextOn }}
          onClose={() => setEditing(null)}
          onSave={async (form) => { await repeatsAPI.update(editing._id, { everyMonths: Number(form.everyMonths), nextOn: form.nextOn }); await load(); }}
          sections={[{ fields: [
            { name: 'everyMonths', label: 'Comes back', options: EVERY },
            { name: 'nextOn', label: 'Next one on', type: 'date', required: true, min: localToday() },
          ] }]}
        />
      )}
      <DataTable
        label="Repeating"
        rows={data}
        onOpen={setEditing}
        columns={[
          { label: kind === 'bill' ? 'Bill' : 'Invoice', cell: (r) => <span className="min-w-0"><span className="block break-words font-medium">{r.name}</span>{r.stopped && <span className="block break-words text-[13px] text-bad">{r.stopped}</span>}</span> },
          { label: 'Comes back', cell: (r) => EVERY.find(([m]) => m === r.everyMonths)?.[1] },
          { label: 'Next one', cell: (r) => <span className="whitespace-nowrap">{r.paused ? <Badge tone="warn" dot>Paused</Badge> : shortDate(r.nextOn)}</span> },
          { label: 'Latest amount', right: true, cell: (r) => <span className="whitespace-nowrap font-medium text-ink">{formatMoney(r.amount, r.currency)}</span> },
        ]}
        actions={(r) => (
          <>
            <IconButton icon={r.paused ? Play : Pause} label={r.paused ? `Go on with ${r.name}` : `Pause ${r.name}`} disabled={busy} onClick={() => pause(r)} />
            <IconButton icon={Trash2} label={`Stop repeating ${r.name}`} disabled={busy} onClick={() => remove(r)} />
          </>
        )}
        empty={<Empty title="Nothing repeats yet">{WORDS[kind].what}</Empty>}
      />
    </>
  );
}
