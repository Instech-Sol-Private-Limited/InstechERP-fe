'use client';

import { useState } from 'react';
import { clientPaymentsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { PAYMENT_STATES } from '../../lib/bd';
import { formatMoney } from '../../lib/currency';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, Tabs } from '../ui';
import { paymentWhen, usePayments } from './usePayments';

const SHOW = { clearing: (s) => s.state === 'clearing', open: (s) => !['clearing', 'paid'].includes(s.state), paid: (s) => s.state === 'paid' };
const EMPTY = { clearing: 'Nothing to confirm', open: 'Nothing planned', paid: 'Nothing paid yet' };

// For Accounts: what clients paid and nobody has confirmed yet. BD works with payments inside each project.
export default function PaymentsPanel() {
  const { data, failed, busy, load, run } = useRecords(clientPaymentsAPI.list);
  const [show, setShow] = useState('clearing');
  const { actions, forms } = usePayments({ today: data?.today, busy, run, confirms: true });
  if (failed) return <LoadError what="the client payments" onRetry={load} />;
  if (!data) return <PageLoading />;
  return (
    <>
      {forms}
      <PageHeader title="Client payments" description="BD asks the client. You confirm that the money arrived" />
      <Tabs label="Which payments" className="mb-6" value={show} onChange={setShow} items={[['clearing', 'To confirm'], ['open', 'Not paid yet'], ['paid', 'Paid']].map(([id, label]) => [id, label, data.stages.filter(SHOW[id]).length])} />
      <Card flush>
        <DataTable
          label="Client payments"
          rows={data.stages.filter(SHOW[show])}
          columns={[
            { label: 'Payment', cell: (s) => <span className="block md:max-w-xs"><span className="font-medium">{s.title}</span><span className="block text-[13px] text-ink-3">{[s.project.name, s.project.clientName].filter(Boolean).join(', ')}</span></span> },
            { label: 'Status', cell: (s) => <Badge tone={PAYMENT_STATES[s.state][1]} dot>{PAYMENT_STATES[s.state][0]}</Badge> },
            { label: 'When', cell: (s) => <span className="block md:max-w-xs"><span className={s.late ? 'text-bad' : ''}>{paymentWhen(s)}{s.late && ', late'}</span>{s.invoice && <span className="block text-[13px] text-ink-3">Invoice {s.invoice.number || 'draft'}</span>}</span> },
            { label: 'Amount', right: true, cell: (s) => <span className="whitespace-nowrap font-medium text-ink">{formatMoney(s.amount, s.currency)}</span> },
          ]}
          actions={show === 'paid' ? undefined : actions}
          empty={<Empty title={EMPTY[show]} />}
        />
      </Card>
    </>
  );
}
