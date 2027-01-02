'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { addDays } from '../../lib/accounts';
import { operationsAPI } from '../../lib/api';
import { formatMoney } from '../../lib/currency';
import { RHYTHMS, SUBSCRIPTION_KINDS, nameOf } from '../../lib/operations';
import { formatDay, localToday, plural } from '../../lib/people';
import { useAddParam } from '../../hooks/useTab';
import { useRecords } from '../../hooks/useRecords';
import { useConfirm } from '../Confirm';
import MoreMenu from '../MoreMenu';
import RecordForm from '../RecordForm';
import PeopleField from '../requests/PeopleField';
import SidePanel from '../SidePanel';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, SearchInput, Segmented, Stat, Stats } from '../ui';

const stateOf = (s) => {
  const today = localToday();
  if (s.ended) return ['Ended', 'plain'];
  if (s.over) return ['Has run out', 'bad'];
  if (s.endedOn) return [`Ends ${formatDay(s.endedOn)}`, 'plain'];
  if (s.decideBy >= today && s.decideBy <= addDays(today, 14)) return ['Decide now', 'warn'];
  return ['Running', 'good'];
};
const State = ({ sub }) => { const [text, tone] = stateOf(sub); return <Badge tone={tone} dot>{text}</Badge>; };
const price = (s) => `${formatMoney(s.amount, s.currency)} ${nameOf(RHYTHMS, s.everyMonths).toLowerCase()}`;

function SubscriptionForm({ sub, data, onClose, onSave }) {
  const people = (sub.people || []).map((p) => p._id);
  const gone = sub.responsible && !data.staff.some((u) => u._id === sub.responsible._id) ? [sub.responsible] : [];
  return (
    <RecordForm
      title={sub._id ? `Edit ${sub.name}` : 'Add a subscription'}
      submitLabel={sub._id ? 'Save changes' : 'Add'}
      initial={{ name: sub.name || '', kind: sub.kind || 'software', provider: sub.provider || '', purpose: sub.purpose || '', repeat: sub.repeat || '', amount: sub.amount ?? '', currency: sub.currency || 'USD', everyMonths: sub.everyMonths || 1, renewsOn: sub.next || '', renewsItself: sub.renewsItself === false ? 'no' : 'yes', noticeDays: sub.noticeDays || '', responsible: sub.responsible?._id || '', seats: sub.seats || '', people, loginAt: sub.loginAt || '', link: sub.link || '', note: sub.note || '' }}
      onClose={onClose}
      onSave={({ repeat, ...form }) => onSave({ ...form, ...(data.bills.length > 0 && { repeat }), amount: Number(form.amount) || 0, everyMonths: Number(form.everyMonths), noticeDays: Number(form.noticeDays) || 0, seats: Number(form.seats) || 0, renewsItself: form.renewsItself === 'yes' })}
      sections={(form) => [
        { fields: [
          { name: 'name', label: 'Name', required: true, maxLength: 120, placeholder: 'Figma, company domain, office internet' },
          { name: 'kind', label: 'Kind', options: SUBSCRIPTION_KINDS },
          data.bills.length > 0 && { name: 'repeat', label: 'Its repeating bill', wide: true, options: [['', 'None, I write the price here'], ...data.bills.map((b) => [b._id, b.name])], hint: 'The price then always comes from the bill' },
          !form.repeat && { name: 'amount', label: 'Price', type: 'number', required: true, min: 0 },
          !form.repeat && { name: 'currency', label: 'Currency', options: [['USD', 'USD'], ['PKR', 'PKR']] },
          !form.repeat && { name: 'everyMonths', label: 'Paid', options: RHYTHMS, wide: true },
          { name: 'renewsOn', label: 'Renews on', type: 'date', required: true },
          { name: 'renewsItself', label: 'What happens then', options: [['yes', 'It renews by itself'], ['no', 'It stops unless we pay']] },
          { name: 'noticeDays', label: form.renewsItself === 'yes' ? 'Cancel this many days before' : 'Decide this many days before', type: 'number', optional: true, max: 365, step: 1, hint: 'Whoever looks after it gets a task a week before that' },
          { name: 'responsible', label: 'Who looks after it', options: [['', 'Operations'], ...[...data.staff, ...gone].map((u) => [u._id, u.name])] },
        ] },
        { title: 'Who uses it', about: 'So access is closed when somebody leaves, and nothing is paid for without use', more: !people.length, fields: [
          { name: 'seats', label: 'Paid for how many people', type: 'number', optional: true, wide: true, step: 1, max: 10000, hint: 'Empty when the price does not depend on it' },
          { name: 'people', wide: true, render: (f, set) => <PeopleField people={[...data.people, ...(sub.left || [])]} chosen={f.people} onChange={(chosen) => set({ people: chosen })} /> },
        ] },
        { title: 'More details', more: true, fields: [
          { name: 'provider', label: 'Provider', optional: true, maxLength: 120 },
          { name: 'link', label: 'Link', type: 'url', optional: true, maxLength: 500, placeholder: 'https://' },
          { name: 'purpose', label: 'What we use it for', optional: true, wide: true, maxLength: 300 },
          { name: 'loginAt', label: 'Where the login is kept', optional: true, wide: true, maxLength: 200, placeholder: 'In the password manager, under Design', hint: 'Never write the password here' },
          { name: 'note', label: 'Note', type: 'textarea', optional: true, wide: true, maxLength: 500, ai: false },
        ] },
      ]}
    />
  );
}

const STEPS = {
  end: { title: 'End this subscription', about: 'Cancel it at the provider too', submit: 'End it', fields: [{ name: 'day', label: 'Last day', type: 'date', required: true, wide: true }], initial: () => ({ day: localToday() }), done: 'Saved' },
  resume: { title: 'Start it again', submit: 'Start', fields: [{ name: 'renewsOn', label: 'Renews on', type: 'date', required: true, wide: true }], initial: () => ({ renewsOn: '' }), done: 'Running again' },
};

function SubscriptionView({ sub: s, busy, run, onEdit, onClose }) {
  const confirm = useConfirm();
  const [step, setStep] = useState('');
  const form = STEPS[step];
  const act = (what, data, message) => run(() => operationsAPI.subscriptionStep(s._id, what, data), message);
  const remove = async () => {
    if ((await confirm({ title: `Delete ${s.name}?`, body: 'Only for something entered by mistake. If you stopped using it, end it instead.' })) && (await run(() => operationsAPI.deleteSubscription(s._id), 'Deleted'))) onClose();
  };
  const facts = [['Price', price(s)], ['In a month', formatMoney(s.monthly, 'PKR')], [s.renewsItself ? 'Renews by itself on' : 'Paid until', formatDay(s.next)], [s.renewsItself ? 'Cancel by' : 'Decide by', s.noticeDays > 0 && formatDay(s.decideBy)], ['Looked after by', s.responsible?.name || 'Operations'], ['Kind', nameOf(SUBSCRIPTION_KINDS, s.kind)], ['Provider', s.provider], ['Used for', s.purpose], ['Where the login is kept', s.loginAt], ['Note', s.note]].filter(([, value]) => value);
  return (
    <>
      <SidePanel
        label={s.name}
        title={<><h2 className="break-words text-lg font-semibold leading-7">{s.name}</h2><div className="mt-1"><State sub={s} /></div></>}
        onClose={onClose}
        footer={(
          <>
            <MoreMenu label={s.name} disabled={busy} up items={[s.endedOn ? { label: 'Start it again', onClick: () => setStep('resume') } : { label: 'End it', onClick: () => setStep('end') }, { label: 'Delete', onClick: remove }]} />
            <button type="button" onClick={onEdit} className="btn-secondary">Edit</button>
            {!s.renewsItself && !s.endedOn && <button type="button" disabled={busy} onClick={() => act('renewed', {}, 'Renewed')} className="btn-primary">It is paid again</button>}
          </>
        )}
      >
        <div className="space-y-6">
          {s.left.length > 0 && <div className="rounded-lg bg-bad-tint px-4 py-3 text-bad"><p>{s.left.map((p) => p.employeeName).join(', ')} left the company. Close their access at the provider, and change shared passwords.</p><button type="button" disabled={busy} onClick={() => act('clear', {}, 'Access is closed')} className="btn-secondary btn-sm mt-3">Access is closed</button></div>}
          <dl className="grid grid-cols-2 gap-4">{facts.map(([label, value]) => <div key={label} className={['Used for', 'Where the login is kept', 'Note'].includes(label) ? 'col-span-2' : ''}><dt className="text-[13px] text-ink-3">{label}</dt><dd className="break-words">{value}</dd></div>)}</dl>
          {s.link && <a href={s.link} target="_blank" rel="noreferrer" className="link">Open the website</a>}
          <section>
            <h3 className="mb-2 font-semibold">Who uses it{s.seats > 0 && <span className="font-normal text-ink-3">, {s.people.length} of {s.seats}</span>}</h3>
            {s.people.length ? <ul className="divide-y divide-line">{s.people.map((p) => <li key={p._id} className="flex items-center justify-between gap-3 py-2"><span>{p.employeeName}</span><span className="text-[13px] text-ink-3">{p.status === 'active' ? p.department : 'Has left'}</span></li>)}</ul> : <p className="text-ink-3">Nobody is written down yet.</p>}
          </section>
        </div>
      </SidePanel>
      {form && <RecordForm title={form.title} description={form.about || s.name} submitLabel={form.submit} initial={form.initial()} onClose={() => setStep('')} onSave={(values) => act(step, values, form.done)} sections={[{ fields: form.fields }]} />}
    </>
  );
}

export default function SubscriptionsPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data, failed, busy, load, run } = useRecords(operationsAPI.subscriptions);
  const [show, setShow] = useState('running');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  useAddParam(() => setEditing({}), !!data);
  if (failed) return <LoadError what="the subscriptions" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { rows: all } = data;
  const go = (more = '') => router.push(`${pathname}?tab=subscriptions${more}`, { scroll: false });
  const sub = all.find((s) => s._id === params.get('open'));
  const running = all.filter((s) => !s.ended);
  const next = [...running].filter((s) => s.next >= localToday()).sort((a, b) => a.next.localeCompare(b.next))[0];
  const monthly = running.reduce((sum, s) => sum + s.monthly, 0);
  const free = running.reduce((sum, s) => sum + s.free, 0);
  const rows = all.filter((s) => s.ended === (show === 'ended') && `${s.name} ${s.provider} ${s.responsible?.name || ''}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => a.next.localeCompare(b.next));
  const add = <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add a subscription</button>;
  return (
    <>
      {sub && <SubscriptionView key={sub._id} sub={sub} busy={busy} run={run} onEdit={() => setEditing(sub)} onClose={() => go()} />}
      {editing && <SubscriptionForm sub={editing} data={data} onClose={() => setEditing(null)} onSave={(form) => run(() => (editing._id ? operationsAPI.updateSubscription(editing._id, form) : operationsAPI.addSubscription(form)), editing._id ? 'Changes saved' : 'Added')} />}
      <PageHeader title="Subscriptions" description="Software, domains, internet and everything else that is paid for again and again" actions={add} />
      <div className="space-y-6">
        {running.length > 0 && (
          <Stats>
            <Stat label="In a month" value={formatMoney(monthly, 'PKR')} />
            <Stat label="In a year" value={formatMoney(monthly * 12, 'PKR')} />
            <Stat label="Next renewal" value={next ? formatDay(next.next) : '—'} note={next?.name} />
            <Stat label="Places nobody uses" value={free} note={free ? plural(running.filter((s) => s.free).length, 'subscription') : undefined} />
          </Stats>
        )}
        <Card flush>
          <div className="filters border-b border-line p-4">
            <SearchInput value={query} onChange={setQuery} placeholder="Search subscriptions" />
            <Segmented label="Which subscriptions" value={show} onChange={setShow} items={[['running', `Running (${running.length})`], ['ended', `Ended (${all.length - running.length})`]]} />
          </div>
          <DataTable
            label="Subscriptions"
            rows={rows}
            onOpen={(s) => go(`&open=${s._id}`)}
            empty={all.length ? <Empty title="No subscription fits" /> : <Empty title="No subscriptions yet" action={add}>Start with the domain, the hosting and the tools the teams pay for. You get a task before each one renews.</Empty>}
            columns={[
              { label: 'Name', cell: (s) => <span className="block min-w-0"><span className="block break-words font-medium">{s.name}</span><span className="block break-words text-[13px] text-ink-3">{[nameOf(SUBSCRIPTION_KINDS, s.kind), s.responsible?.name].filter(Boolean).join(', ')}{s.left.length > 0 && <span className="text-bad">, {plural(s.left.length, 'person', 'people')} left</span>}</span></span> },
              { label: 'Price', right: true, cell: (s) => <span className="block whitespace-nowrap">{formatMoney(s.amount, s.currency)}<span className="block text-[13px] text-ink-3">{nameOf(RHYTHMS, s.everyMonths).toLowerCase()}</span></span> },
              { label: 'Used by', cell: (s) => (s.seats ? `${s.people.length} of ${s.seats}` : s.people.length || '—') },
              { label: 'Renews', cell: (s) => <span className="block whitespace-nowrap">{formatDay(s.next)}<span className="block text-[13px] text-ink-3">{s.renewsItself ? 'by itself' : 'has to be paid'}</span></span> },
              { label: 'State', cell: (s) => <State sub={s} /> },
            ]}
          />
        </Card>
      </div>
    </>
  );
}
