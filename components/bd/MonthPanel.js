'use client';

import { useState } from 'react';
import { bdAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { formatMoney } from '../../lib/currency';
import { formatMonth, localToday, shiftMonth } from '../../lib/people';
import { KpiTable, TargetsForm } from '../KpiTable';
import MonthPicker from '../MonthPicker';
import WhatWorks from './WhatWorks';
import { Card, DataTable, Empty, LoadError, PageHeader, PageLoading, Person, Stat, Stats } from '../ui';

const percent = (n) => (n === null ? '—' : `${n}%`);
const results = [
  { label: 'Sent', right: true, cell: (p) => p.sent },
  { label: 'Viewed', right: true, cell: (p) => percent(p.viewRate) },
  { label: 'Answered', right: true, cell: (p) => percent(p.replyRate) },
  { label: 'Connects', right: true, cell: (p) => p.connects },
];

function Month({ month, setMonth }) {
  const { data, failed, load, run } = useRecords(() => bdAPI.figures(month));
  const [editing, setEditing] = useState(false);
  if (failed) return <LoadError what="the month" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { all, last } = data;
  const before = formatMonth(shiftMonth(month, -1));
  const was = (key, money = true) => `${before}: ${money ? formatMoney(last[key]) : last[key]}`;
  return (
    <>
      {editing && <TargetsForm title="Targets for BD" figures={data.figures} onClose={() => setEditing(false)} onSave={(form) => run(() => bdAPI.saveTargets(form), 'Targets saved')} />}
      <PageHeader title="Month and KPIs" description="Worked out from the log, the leads and the payments" actions={<><MonthPicker value={month} max={localToday().slice(0, 7)} onChange={setMonth} />{data.canSetTargets && <button type="button" onClick={() => setEditing(true)} className="btn-secondary">Set targets</button>}</>} />
      <div className="space-y-6">
        <Stats>
          <Stat label="Projects won" value={all.won} note={was('won', false)} />
          <Stat label="Worth" value={formatMoney(all.value)} note={was('value')} />
          <Stat label="Received from clients" value={formatMoney(all.received)} note={was('received')} />
          <Stat label="After platform fees" value={formatMoney(all.afterFees)} note={`${formatMoney(all.fees)} in fees`} />
          <Stat label="Projects delivered" value={all.finished} note={was('finished', false)} />
          <Stat label="Spent on connects" value={formatMoney(all.connectsCost)} note={was('connectsCost')} />
          <Stat label="Withdrawn" value={formatMoney(all.withdrawn)} note={`${formatMoney(all.withdrawalFees)} in fees`} />
          <Stat label="Arrived after withdrawal" value={formatMoney(all.arrived)} note={was('arrived')} />
        </Stats>
        <Card title="KPIs" flush><KpiTable label="BD KPIs" figures={data.figures} /></Card>
        <Card title="By person" flush>
          <DataTable
            label="By person"
            rows={data.people}
            rowKey={(p) => p.key}
            columns={[
              { label: 'Person', cell: (p) => <Person name={p.name} /> },
              ...results,
              { label: 'Meetings', right: true, cell: (p) => p.meetings },
              { label: 'Won', right: true, cell: (p) => p.won },
              { label: 'Worth', right: true, cell: (p) => (p.value ? formatMoney(p.value) : '—') },
            ]}
            empty={<Empty title="Nobody has logged anything" />}
          />
        </Card>
        <Card title="By profile" flush>
          <DataTable label="By profile" rows={data.profiles} rowKey={(p) => p.profile} columns={[{ label: 'Profile', cell: (p) => <span className="font-medium">{p.profile}</span> }, ...results]} empty={<Empty title="No proposals in this month" />} />
        </Card>
        <WhatWorks />
      </div>
    </>
  );
}

export default function MonthPanel() {
  const [month, setMonth] = useState(localToday().slice(0, 7));
  return <Month key={month} month={month} setMonth={setMonth} />;
}
