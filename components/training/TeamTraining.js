'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus } from 'lucide-react';
import { trainingAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { formatMoney } from '../../lib/currency';
import { TRAINING_KINDS, isLate, kindName } from '../../lib/growth';
import { localToday, plural, shortDate } from '../../lib/people';
import { runsHr } from '../../lib/roles';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import PeopleField from '../requests/PeopleField';
import SidePanel from '../SidePanel';
import { Card, DataTable, Empty, LoadError, PageHeader, PageLoading, Person, SearchInput, Tabs } from '../ui';
import { Out, TrainingState, certificateFields } from './parts';

const blank = { employees: [], title: '', kind: 'course', provider: '', link: '', startOn: '', dueOn: '', note: '', cost: '', currency: 'PKR' };

// Gives training, changes it, or says yes to what somebody asked for.
function PlanForm({ training, yes, people, seesCost, onClose, onSave }) {
  const old = !!training._id;
  return (
    <RecordForm
      title={yes ? 'Say yes to this training' : old ? 'Edit training' : 'Give training'}
      description={old ? training.employee.employeeName : 'Each person gets a notification and their own entry'}
      submitLabel={yes ? 'Say yes' : old ? 'Save changes' : 'Give training'}
      initial={{ ...Object.fromEntries(Object.keys(blank).map((k) => [k, training[k] ?? blank[k]])), comment: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [
        { fields: [
          !old && { name: 'employees', wide: true, render: (f, set) => <PeopleField people={people} chosen={f.employees} onChange={(employees) => set({ employees })} /> },
          { name: 'title', label: 'What to learn', required: true, wide: true, maxLength: 120, placeholder: 'React testing' },
          { name: 'kind', label: 'Kind', options: TRAINING_KINDS },
          { name: 'provider', label: 'Given by', optional: true, maxLength: 120, placeholder: 'Udemy, Coursera' },
          { name: 'link', label: 'Link', type: 'url', optional: true, wide: true, maxLength: 500, placeholder: 'https://' },
          { name: 'startOn', label: 'Start', type: 'date', optional: true },
          { name: 'dueOn', label: 'Finish by', type: 'date', optional: true, min: form.startOn || undefined, hint: 'With a reminder three days before' },
          { name: 'note', label: 'Note for the employee', type: 'textarea', optional: true, wide: true, maxLength: 1000 },
          yes && { name: 'comment', label: 'Your answer', type: 'textarea', optional: true, wide: true, maxLength: 500, ai: false },
        ] },
        seesCost && { title: 'Cost', fields: [
          { name: 'cost', label: 'Cost for each person', type: 'number', optional: true, hint: 'For planning, seen by HR and Accounts. What you pay is entered as a bill or expense' },
          { name: 'currency', label: 'Currency', options: [['PKR', 'PKR'], ['USD', 'USD']] },
        ] },
      ].filter(Boolean)}
    />
  );
}

function TrainingView({ training: t, seesCost, busy, run, onForm, onClose }) {
  const confirm = useConfirm();
  const done = (call, message) => run(call, message).then((ok) => ok && onClose());
  const no = async () => {
    const comment = await confirm({ title: 'Say no to this training?', body: t.title, action: 'Say no', input: { label: `Why not (${t.employee.employeeName} sees this)`, required: true } });
    if (comment) done(() => trainingAPI.answer(t._id, { approve: false, comment }), 'Answer sent');
  };
  const back = async () => {
    const comment = await confirm({ title: 'Not finished yet?', body: t.title, action: 'Send back', danger: false, input: { label: 'What is still missing', required: true } });
    if (comment) done(() => trainingAPI.back(t._id, comment), 'Sent back');
  };
  const remove = async () => {
    if (await confirm({ title: `Delete ${t.title}?`, body: `${t.employee.employeeName} no longer has to do it.` })) done(() => trainingAPI.delete(t._id), 'Training deleted');
  };
  const button = (label, onClick, look = 'btn-secondary') => <button key={label} type="button" disabled={busy} onClick={onClick} className={look}>{label}</button>;
  const actions = !t.manages ? [] : {
    asked: [button('Say no', no), button('Say yes', () => onForm('yes'), 'btn-primary')],
    planned: [button('Delete', remove, 'btn-quiet'), button('Edit', () => onForm('edit'))],
    started: [button('Delete', remove, 'btn-quiet'), button('Edit', () => onForm('edit'))],
    finished: [button('Not finished yet', back), button('Confirm', () => onForm('confirm'), 'btn-primary')],
  }[t.status] || [];
  const rows = [
    ['Kind', kindName(t.kind)], ['Given by', t.provider], ['Start', t.startOn && shortDate(t.startOn)], ['Finish by', t.dueOn && shortDate(t.dueOn)], ['Why they want it', t.why], ['Note', t.note], ['Answer', t.answer],
    ['Finished', t.finishedOn && shortDate(t.finishedOn)], ['Confirmed', t.confirmedOn && `${shortDate(t.confirmedOn)}${t.confirmedBy?.name ? ` by ${t.confirmedBy.name}` : ''}`], ['Certificate expires', t.certificateExpiresOn && shortDate(t.certificateExpiresOn)],
    seesCost && ['Planned cost', t.cost > 0 && formatMoney(t.cost, t.currency)],
  ].filter((r) => r && r[1]);
  return (
    <SidePanel title={t.title} onClose={onClose} footer={actions.length > 0 && actions}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><Person name={t.employee.employeeName} detail={t.employee.designation} /><TrainingState training={t} /></div>
      <dl className="space-y-4">{rows.map(([label, value]) => <div key={label}><dt className="text-[13px] text-ink-3">{label}</dt><dd className="whitespace-pre-line break-words">{value}</dd></div>)}</dl>
      <p className="mt-5 flex flex-wrap gap-x-4 gap-y-2 empty:hidden"><Out href={t.link}>Open the page</Out><Out href={t.certificateLink}>Certificate</Out></p>
    </SidePanel>
  );
}

const VIEWS = {
  answer: (t) => ['asked', 'finished'].includes(t.status),
  open: (t) => ['planned', 'started'].includes(t.status),
  learned: (t) => t.status === 'confirmed',
};

// HR sees everybody, managers their own team, Accounts everybody for the costs.
export default function TeamTraining() {
  const { user } = useAuth();
  const { data, failed, busy, load, run } = useRecords(trainingAPI.list);
  const [chosen, setChosen] = useState(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState(null); // 'new' | 'edit' | 'yes' | 'confirm'
  useAddParam(() => setForm('new'), !!data?.people.length);
  if (failed) return <LoadError what="the training" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { trainings, people, seesCost } = data;
  const view = chosen || (trainings.some(VIEWS.answer) ? 'answer' : 'open');
  const wanted = query.trim().toLowerCase();
  const rows = trainings.filter(VIEWS[view]).filter((t) => `${t.employee.employeeName} ${t.title} ${t.provider}`.toLowerCase().includes(wanted))
    .sort((a, b) => (view === 'learned' ? b.confirmedOn.localeCompare(a.confirmedOn) : (a.dueOn || '9999').localeCompare(b.dueOn || '9999')));
  const training = open && trainings.find((t) => t._id === open);
  const save = async (values) => {
    if (form === 'new') {
      if (!values.employees.length) { toast.error('Choose at least one person'); return false; }
      const res = await trainingAPI.give(values);
      toast.success(`Given to ${plural(res.data.data.given, 'person', 'people')}`);
      setChosen('open');
    } else {
      await (form === 'yes' ? trainingAPI.answer(open, { ...values, approve: true }) : trainingAPI.update(open, values));
      toast.success(form === 'yes' ? 'Answer sent' : 'Training updated');
      setOpen(null);
    }
    load();
    return true;
  };
  const day = (t) => ({
    learned: shortDate(t.confirmedOn), open: t.dueOn ? <span className={isLate(t) ? 'font-medium text-bad' : ''}>{shortDate(t.dueOn)}</span> : 'No date', answer: shortDate(t.status === 'asked' ? t.createdAt : t.finishedOn),
  }[view]);
  const expired = (t) => t.certificateExpiresOn && t.certificateExpiresOn < localToday();
  return (
    <>
      {['new', 'edit', 'yes'].includes(form) && <PlanForm training={form === 'new' ? {} : training} yes={form === 'yes'} people={people} seesCost={seesCost} onClose={() => setForm(null)} onSave={save} />}
      {form === 'confirm' && training && (
        <RecordForm
          title="Confirm this training"
          description={`${training.employee.employeeName}, ${training.title}`}
          submitLabel="Confirm"
          initial={{ certificateLink: training.certificateLink, certificateExpiresOn: training.certificateExpiresOn }}
          onClose={() => setForm(null)}
          onSave={async (values) => { await trainingAPI.confirm(training._id, values); toast.success('Confirmed'); setOpen(null); load(); }}
          sections={[{ fields: certificateFields }]}
        />
      )}
      {training && !form && <TrainingView training={training} seesCost={seesCost} busy={busy} run={run} onForm={setForm} onClose={() => setOpen(null)} />}
      <PageHeader title="Training" description={runsHr(user) ? 'What people learn, what they ask for, and what they have learned' : 'What your team learns, asks for, and has learned'} actions={people.length > 0 && <button type="button" onClick={() => setForm('new')} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Give training</button>} />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs label="Training" value={view} onChange={setChosen} items={[['answer', 'For you'], ['open', 'To do'], ['learned', 'Learned']].map(([id, label]) => [id, label, trainings.filter(VIEWS[id]).length])} />
          {trainings.length > 5 && <SearchInput value={query} onChange={setQuery} placeholder="Search person or training" />}
        </div>
        <Card flush>
          <DataTable
            key={view}
            label="Training"
            rows={rows}
            onOpen={(t) => setOpen(t._id)}
            columns={[
              { label: 'Person', cell: (t) => <Person name={t.employee.employeeName} detail={t.employee.department} /> },
              { label: 'Training', cell: (t) => <span className="block min-w-0"><span className="block break-words font-medium">{t.title}</span><span className="block text-[13px] text-ink-3">{[kindName(t.kind), t.provider].filter(Boolean).join(', ')}</span></span> },
              { label: { answer: 'Since', open: 'Finish by', learned: 'Confirmed' }[view], cell: (t) => <span className="whitespace-nowrap">{day(t)}</span> },
              view === 'learned' ? { label: 'Certificate', cell: (t) => (t.certificateExpiresOn ? <span className={expired(t) ? 'text-bad' : ''}>{expired(t) ? 'Expired' : 'Until'} {shortDate(t.certificateExpiresOn)}</span> : t.certificateLink ? 'Yes' : '—') } : { label: 'Status', cell: (t) => <TrainingState training={t} /> },
              ...(seesCost ? [{ label: 'Planned cost', right: true, wide: true, cell: (t) => (t.cost > 0 ? <span className="whitespace-nowrap">{formatMoney(t.cost, t.currency)}</span> : '—') }] : []),
            ]}
            empty={<Empty title={wanted ? 'Nothing matches' : { answer: 'Nothing waiting for you', open: 'No open training', learned: 'Nothing learned yet' }[view]}>{wanted ? 'Try another name.' : { answer: 'When somebody asks for training or finishes it, it shows up here.', open: 'Give somebody a course, a workshop, a certificate or a book to read.', learned: 'Finished training is listed here once it is confirmed.' }[view]}</Empty>}
          />
        </Card>
      </div>
    </>
  );
}
