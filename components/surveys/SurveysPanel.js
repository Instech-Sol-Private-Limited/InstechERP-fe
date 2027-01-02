'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import { surveysAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { QUESTION_KINDS } from '../../lib/growth';
import { localToday, plural, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import DepartmentsField from '../DepartmentsField';
import RecordForm from '../RecordForm';
import { Badge, BarList, Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, PageLoading, Stat, Stats } from '../ui';

const BASE = '/hr?tab=surveys';
const inDays = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA');
const question = { kind: 'scale', text: '', options: [] };
const toForm = (s) => ({ title: s.title || '', note: s.note || '', departments: s.departments || [], closesOn: s.closesOn || inDays(7), questions: (s.questions?.length ? s.questions : [question]).map((q) => ({ kind: q.kind, text: q.text, options: (q.options || []).join('\n') })) });
const fromForm = (form) => ({ ...form, questions: form.questions.map((q) => ({ ...q, options: q.options.split('\n').map((o) => o.trim()).filter(Boolean) })) });

function Questions({ questions, onChange }) {
  const change = (i, patch) => onChange(questions.map((q, n) => (n === i ? { ...q, ...patch } : q)));
  return (
    <div className="space-y-3">
      {questions.map((q, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-line p-3">
          <div className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-ink-3">{i + 1}.</span>
            <select aria-label={`Kind of question ${i + 1}`} className="input flex-1" value={q.kind} onChange={(e) => change(i, { kind: e.target.value })}>{QUESTION_KINDS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
            <IconButton icon={Trash2} label={`Delete question ${i + 1}`} disabled={questions.length === 1} onClick={() => onChange(questions.filter((_, n) => n !== i))} />
          </div>
          <textarea aria-label={`Question ${i + 1}`} className="input !min-h-[64px]" rows={2} required maxLength={200} value={q.text} onChange={(e) => change(i, { text: e.target.value })} placeholder={{ scale: 'I get the help I need to do my work well.', recommend: 'How likely are you to recommend our company as a place to work?', choice: 'What would help you most?', text: 'What is the one thing we should change first?' }[q.kind]} />
          {q.kind === 'choice' && <textarea aria-label={`Answers of question ${i + 1}`} className="input" rows={3} required value={q.options} onChange={(e) => change(i, { options: e.target.value })} placeholder="One answer on each line" />}
        </div>
      ))}
      {questions.length < 15 && <button type="button" onClick={() => onChange([...questions, question])} className="btn-secondary btn-sm"><Plus size={15} strokeWidth={1.5} /> Add a question</button>}
      <p className="text-[13px] text-ink-3">Ask about one thing at a time, and never for something that shows who somebody is.</p>
    </div>
  );
}

function SurveyForm({ survey, departments, onClose, onSave }) {
  return (
    <RecordForm
      title={survey._id ? 'Edit survey' : 'New survey'}
      description="It is saved as a draft first. Nobody sees it before you open it"
      submitLabel="Save draft"
      initial={toForm(survey)}
      onClose={onClose}
      onSave={onSave}
      sections={[
        { fields: [
          { name: 'title', label: 'Title', required: true, wide: true, maxLength: 120, placeholder: 'Monthly pulse, January' },
          { name: 'note', label: 'Why you ask', type: 'textarea', optional: true, wide: true, maxLength: 500, ai: false, placeholder: 'What you will do with the answers' },
          { name: 'closesOn', label: 'Last day to answer', type: 'date', min: localToday(), required: true },
          { name: 'departments', wide: true, render: (form, set) => <DepartmentsField departments={departments} chosen={form.departments} onChange={(d) => set({ departments: d })} /> },
        ] },
        { title: 'Questions', fields: [{ name: 'questions', wide: true, render: (form, set) => <Questions questions={form.questions} onChange={(questions) => set({ questions })} /> }] },
      ]}
    />
  );
}

const signed = (n) => (n > 0 ? `+${n}` : String(n));
function Change({ value }) {
  if (value === undefined) return null;
  return <Badge tone={value > 0 ? 'good' : value < 0 ? 'bad' : 'plain'}>{value ? `${signed(value)} since last time` : 'Same as last time'}</Badge>;
}

function Result({ question: q, number }) {
  const body = () => {
    if (q.few) return <p className="text-ink-3">Fewer than 5 people answered this question, so it stays hidden.</p>;
    if (q.kind === 'text') return q.texts.length ? <ul className="space-y-2">{q.texts.map((t, i) => <li key={i} className="whitespace-pre-line break-words rounded-lg bg-canvas px-4 py-2.5">{t}</li>)}</ul> : <p className="text-ink-3">Nobody wrote anything.</p>;
    if (q.kind === 'choice') return <BarList rows={q.options.map((o) => ({ label: o.label, value: o.count }))} format={(n) => plural(n, 'answer')} />;
    const [score, of, width, note] = q.kind === 'scale'
      ? [q.score.toFixed(1), 'of 5', ((q.score - 1) / 4) * 100, `Average of ${plural(q.given, 'answer')}, from 1 (strongly disagree) to 5 (strongly agree)`]
      : [signed(q.score), '', (q.score + 100) / 2, `${q.yes}% would recommend us (9 or 10), ${q.no}% would not (0 to 6). The score is the difference, from -100 to +100`];
    return (
      <>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><p><span className="text-[24px] font-semibold leading-8 tracking-[-.02em]">{score}</span> <span className="text-ink-3">{of}</span></p><Change value={q.change} /></div>
        <div className="mt-2 h-1.5 max-w-md rounded bg-[#E7EBE9]" aria-hidden="true"><div className="h-full rounded bg-brand" style={{ width: `${Math.max(width, 1)}%` }} /></div>
        <p className="mt-2 text-[13px] text-ink-3">{note}</p>
      </>
    );
  };
  return <li className="px-5 py-5"><h3 className="mb-3 break-words font-medium"><span className="text-ink-3">{number}.</span> {q.text}</h3>{body()}</li>;
}

function Results({ survey }) {
  const { data, failed, load } = useRecords(() => surveysAPI.results(survey._id));
  if (failed) return <LoadError what="the results" onRetry={load} />;
  if (!data) return <Card flush><Loading /></Card>;
  if (data.state !== 'ready') return <Card flush><Empty title={data.state === 'few' ? 'Too few answers to show' : 'Results come after the last day'}>{data.state === 'few' ? 'Fewer than 5 people answered. To keep them anonymous, the answers stay hidden for good.' : 'Until then nobody can see them, so that nobody can work out who answered what.'}</Empty></Card>;
  return <Card title="Results" description={data.last ? `Compared with ${data.last.title}, ${shortDate(data.last.closesOn)}` : 'Ask the same questions again to see what changes'} flush><ol className="divide-y divide-line">{data.questions.map((q, i) => <Result key={q._id} question={q} number={i + 1} />)}</ol></Card>;
}

const STATES = { draft: ['info', 'Draft'], open: ['warn', 'Open'], closed: ['good', 'Closed'] };
const State = ({ survey }) => <Badge tone={STATES[survey.state][0]} dot>{STATES[survey.state][1]}</Badge>;

function SurveyView({ survey: s, min, busy, run, onEdit, onAgain, onDay }) {
  const router = useRouter();
  const confirm = useConfirm();
  const open = async () => {
    if (await confirm({ title: `Open ${s.title}?`, body: `${s.departments.length ? `Everybody in ${s.departments.join(' and ')}` : 'Every employee with a login'} can answer until ${shortDate(s.closesOn)}. The questions can no longer be changed.`, action: 'Open survey', danger: false })) run(() => surveysAPI.open(s._id), 'The survey is open');
  };
  const close = async () => {
    if (await confirm({ title: 'Close it now?', body: `${s.answered} of ${s.invited} people have answered. A closed survey cannot be opened again${s.answered < min ? `, and with fewer than ${min} answers there are no results` : ''}.`, action: 'Close survey' })) run(() => surveysAPI.close(s._id), 'The survey is closed');
  };
  const remove = async () => {
    if (await confirm({ title: `Delete ${s.title}?`, body: 'It is only a draft, nobody has seen it.' }) && await run(() => surveysAPI.delete(s._id), 'Draft deleted')) router.push(BASE);
  };
  const button = (label, onClick, look = 'btn-secondary') => <button key={label} type="button" disabled={busy} onClick={onClick} className={look}>{label}</button>;
  return (
    <>
      <PageHeader
        title={s.title}
        back={{ href: BASE, label: 'All surveys' }}
        description={s.note || undefined}
        actions={{ draft: [button('Delete draft', remove, 'btn-quiet'), button('Edit', onEdit), button('Open survey', open, 'btn-primary')], open: [button('Change last day', onDay), button('Close now', close)], closed: [button('Ask again', onAgain, 'btn-primary')] }[s.state]}
      />
      <div className="space-y-6">
        {s.state === 'draft' ? (
          <Card title="Questions" flush><ol className="divide-y divide-line">{s.questions.map((q, i) => <li key={q._id} className="px-5 py-4"><p className="break-words font-medium"><span className="text-ink-3">{i + 1}.</span> {q.text}</p><p className="text-[13px] text-ink-3">{QUESTION_KINDS.find(([id]) => id === q.kind)[1]}{q.options.length > 0 && `: ${q.options.join(', ')}`}</p></li>)}</ol></Card>
        ) : (
          <>
            <Stats columns={3}>
              <Stat label="Answered" value={`${s.answered} of ${s.invited}`} note={`${Math.round((s.answered / s.invited) * 100)}% of everybody who was asked`} />
              <Stat label={s.state === 'open' ? 'Open until' : 'Closed on'} value={shortDate(s.closesOn)} />
              <Stat label="Asked" value={s.departments.join(', ') || 'Everyone'} className="col-span-2 lg:col-span-1" />
            </Stats>
            <Results key={s.state} survey={s} />
          </>
        )}
      </div>
    </>
  );
}

export default function SurveysPanel() {
  const router = useRouter();
  const open = useSearchParams().get('open');
  const { data, failed, busy, load, run } = useRecords(surveysAPI.list);
  const [editing, setEditing] = useState(null);
  const [moving, setMoving] = useState(null);
  const [choosing, setChoosing] = useState(false);
  useAddParam(() => setChoosing(true), !!data);
  if (failed) return <LoadError what="the surveys" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { surveys, ready, departments, min } = data;
  const survey = open && surveys.find((s) => s._id === open);
  const save = async (form) => {
    const res = await (editing._id ? surveysAPI.update(editing._id, fromForm(form)) : surveysAPI.create(fromForm(form)));
    toast.success('Draft saved');
    await load();
    if (!editing._id) router.push(`${BASE}&open=${res.data.data._id}`);
  };
  const forms = (
    <>
      {editing && <SurveyForm survey={editing} departments={departments} onClose={() => setEditing(null)} onSave={save} />}
      {moving && <RecordForm title="Change the last day" description={moving.title} initial={{ closesOn: moving.closesOn }} onClose={() => setMoving(null)} onSave={async (form) => { await surveysAPI.lastDay(moving._id, form); toast.success('Last day changed'); load(); }} sections={[{ fields: [{ name: 'closesOn', label: 'Last day to answer', type: 'date', min: localToday(), required: true, wide: true }] }]} />}
    </>
  );
  if (survey) return <>{forms}<SurveyView key={survey._id} survey={survey} min={min} busy={busy} run={run} onEdit={() => setEditing(survey)} onDay={() => setMoving(survey)} onAgain={() => setEditing({ ...survey, _id: undefined, closesOn: inDays(7) })} /></>;
  const start = (template) => {
    setChoosing(false);
    setEditing(template ? { title: template.title, questions: template.questions, closesOn: inDays(template.days) } : {});
  };
  return (
    <>
      {forms}
      <PageHeader title="Staff surveys" description={`Anonymous, always. Results show after the last day and from ${min} answers on`} actions={<button type="button" onClick={() => setChoosing(!choosing)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New survey</button>} />
      <div className="space-y-6">
        {(choosing || !surveys.length) && (
          <Card title="Start from a ready-made survey" description="You can change every question" action={<button type="button" onClick={() => start(null)} className="btn-secondary btn-sm">Start empty</button>}>
            <ul className="grid gap-3 sm:grid-cols-3">
              {ready.map((t) => <li key={t.key}><button type="button" onClick={() => start(t)} className="h-full w-full rounded-lg border border-line p-4 text-left transition-colors hover:border-ink-3"><span className="block font-medium">{t.title}</span><span className="mt-0.5 block text-[13px] text-ink-3">{t.about}</span></button></li>)}
            </ul>
          </Card>
        )}
        {surveys.length > 0 && (
          <Card flush>
            <DataTable
              label="Staff surveys"
              rows={surveys}
              onOpen={(s) => router.push(`${BASE}&open=${s._id}`)}
              columns={[
                { label: 'Survey', cell: (s) => <span className="block min-w-0"><span className="block break-words font-medium">{s.title}</span><span className="block text-[13px] text-ink-3">{plural(s.questions.length, 'question')}</span></span> },
                { label: 'For', cell: (s) => s.departments.join(', ') || 'Everyone' },
                { label: 'Last day', cell: (s) => <span className="whitespace-nowrap">{shortDate(s.closesOn)}</span> },
                { label: 'Answered', cell: (s) => (s.state === 'draft' ? '—' : <span className="whitespace-nowrap">{s.answered} of {s.invited}</span>) },
                { label: 'Status', cell: (s) => <State survey={s} /> },
              ]}
            />
          </Card>
        )}
      </div>
    </>
  );
}
