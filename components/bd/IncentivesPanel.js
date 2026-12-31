'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { bdAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { formatMoney } from '../../lib/currency';
import { dayText } from '../../lib/delivery';
import { localToday } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Person, Stat, Stats } from '../ui';

export default function IncentivesPanel() {
  const { data, failed, busy, load, run } = useRecords(bdAPI.incentives);
  const confirm = useConfirm();
  const [paying, setPaying] = useState(null);
  const [rate, setRate] = useState(null); // { user?, name?, percent }
  if (failed) return <LoadError what="the incentives" onRetry={load} />;
  if (!data) return <PageLoading />;
  const total = (key) => formatMoney(data.people.reduce((s, p) => s + p[key], 0));
  const remove = async (p) => {
    if (await confirm({ title: 'Delete this payment?', body: `${formatMoney(p.amount)} to ${p.user?.name || 'somebody who left'}` })) run(() => bdAPI.deletePayout(p._id), 'Deleted');
  };
  return (
    <>
      {paying && (
        <RecordForm title={`Pay ${paying.name}`} description={`${formatMoney(paying.left)} is left to pay`} submitLabel="Record the payment" initial={{ amount: paying.left, day: localToday(), note: '' }} onClose={() => setPaying(null)} onSave={(f) => run(() => bdAPI.payIncentive({ ...f, user: paying._id }), 'Recorded')}
          sections={[{ fields: [{ name: 'amount', label: 'Amount in USD', type: 'number', required: true, max: paying.left }, { name: 'day', label: 'Paid on', type: 'date', required: true, max: localToday() }, { name: 'note', label: 'Note', wide: true, optional: true, maxLength: 300, hint: 'This keeps the record. Put the money itself through payroll or expenses' }] }]} />
      )}
      {rate && (
        <RecordForm title={rate.user ? `Rate for ${rate.name}` : 'Standard rate'} initial={{ percent: rate.percent }} onClose={() => setRate(null)} onSave={(f) => run(() => bdAPI.setRate({ ...f, user: rate.user }), 'Saved')}
          sections={[{ fields: [{ name: 'percent', label: 'Share of the money received (%)', type: 'number', required: true, max: 100, wide: true, hint: 'It also changes what was earned before and not paid yet' }] }]} />
      )}
      <PageHeader title={data.all ? 'BD incentives' : 'My incentives'} description={`${data.standard}% of what the client paid, once Accounts has confirmed the money`} actions={data.canSetRates && <button type="button" onClick={() => setRate({ percent: data.standard })} className="btn-secondary">Change standard rate</button>} />
      <div className="space-y-6">
        <Stats columns={3}><Stat label="Earned" value={total('earned')} /><Stat label="Paid out" value={total('paid')} /><Stat label="Left to pay" value={total('left')} /></Stats>
        {data.all && (
          <Card title="By person" flush>
            <DataTable
              label="By person"
              rows={data.people}
              columns={[
                { label: 'Person', cell: (p) => <Person name={p.name} detail={`${p.percent}%`} /> },
                { label: 'Received from clients', right: true, cell: (p) => formatMoney(p.received) },
                { label: 'Earned', right: true, cell: (p) => formatMoney(p.earned) },
                { label: 'Paid out', right: true, cell: (p) => formatMoney(p.paid) },
                { label: 'Left', right: true, cell: (p) => <span className="font-medium text-ink">{formatMoney(p.left)}</span> },
              ]}
              actions={data.canPay || data.canSetRates ? (p) => (
                <>
                  {data.canPay && p.left > 0 && <button type="button" onClick={() => setPaying(p)} className="btn-secondary btn-sm">Record payment</button>}
                  {data.canSetRates && <button type="button" onClick={() => setRate({ user: p._id, name: p.name, percent: p.percent })} className="btn-quiet btn-sm">Rate</button>}
                </>
              ) : undefined}
              empty={<Empty title="No incentives yet">Choose who won each project in the milestone tracker.</Empty>}
            />
          </Card>
        )}
        <Card title="By project" flush>
          <DataTable
            label="By project"
            rows={data.projects}
            columns={[
              { label: 'Project', cell: (p) => <span><span className="font-medium">{p.name}</span><span className="block text-[13px] text-ink-3">{p.clientName}</span></span> },
              data.all && { label: 'Person', cell: (p) => p.bd.name },
              { label: 'Received', right: true, cell: (p) => formatMoney(p.received) },
              { label: 'Rate', right: true, cell: (p) => `${p.percent}%` },
              { label: 'Earned', right: true, cell: (p) => formatMoney(p.earned) },
            ].filter(Boolean)}
            empty={<Empty title="No projects yet">Projects you win show up here with what they earn you.</Empty>}
          />
        </Card>
        {data.payouts.length > 0 && (
          <Card title="Paid out" flush>
            <DataTable
              label="Paid out"
              rows={data.payouts}
              columns={[
                { label: 'Day', cell: (p) => <span className="font-medium">{dayText(p.day)}</span> },
                data.all && { label: 'Person', cell: (p) => p.user?.name || 'Somebody who left' },
                { label: 'Note', cell: (p) => p.note || '—' },
                { label: 'Amount', right: true, cell: (p) => formatMoney(p.amount) },
              ].filter(Boolean)}
              actions={data.canPay ? (p) => <IconButton icon={Trash2} label="Delete" disabled={busy} onClick={() => remove(p)} /> : undefined}
            />
          </Card>
        )}
      </div>
    </>
  );
}
