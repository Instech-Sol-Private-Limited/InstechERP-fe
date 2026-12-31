'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { RefreshCw } from 'lucide-react';
import { aiAPI } from '../../lib/api';
import { withUnit } from '../../lib/founder';
import { errorText, formatMoment, shortDate } from '../../lib/people';
import { useAi } from '../../hooks/useAi';
import { useRecords } from '../../hooks/useRecords';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import SidePanel from '../SidePanel';
import { Badge, Card, Empty, LoadError, PageHeader, PageLoading } from '../ui';
import Feedback from './Feedback';

export const DIRECTIONS = { right: ['good', 'In the right direction'], mixed: ['warn', 'Partly in the right direction'], wrong: ['bad', 'In the wrong direction'], unclear: ['plain', 'Too little is recorded to say'] };
export const Direction = ({ value }) => <Badge tone={DIRECTIONS[value][0]} dot>{DIRECTIONS[value][1]}</Badge>;
const TONES = { good: ['good', 'Good'], watch: ['warn', 'Watch'], bad: ['bad', 'Problem'] };
const ANSWERS = { doing: ['info', 'Being done'], done: ['good', 'Done'], no: ['plain', 'Not doing it'] };
const show = (value, unit) => (value === null || value === undefined ? 'not known' : withUnit(value, unit));

function Suggestion({ suggestion: s, figure, busy, run, onGive }) {
  const confirm = useConfirm();
  const say = (answer, note = '') => run(() => aiAPI.answer(s._id, { answer, note }));
  const refuse = async () => {
    const note = await confirm({ title: 'Not doing this?', body: s.title, action: 'Not doing it', danger: false, input: { label: 'Why? The next suggestions take it into account', required: true } });
    if (note) say('no', note);
  };
  const who = s.task?.assignees?.map((a) => a.name).join(', ');
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <h3 className="min-w-0 flex-1 basis-60 text-[15px] font-semibold">{s.title}</h3>
        {s.answer && <Badge tone={ANSWERS[s.answer][0]} dot>{ANSWERS[s.answer][1]}</Badge>}
      </div>
      <p className="mt-1 text-ink-2">{s.why}</p>
      <p className="mt-1.5"><span className="font-medium">First step:</span> {s.step}</p>
      {figure && s.answer && s.answer !== 'no' && s.then !== null && <p className="mt-1.5 text-[13px] text-ink-3">{figure.label}: {show(s.then, figure.unit)} then, {show(figure.value, figure.unit)} now</p>}
      {s.answer === 'no' && s.note && <p className="mt-1.5 text-[13px] text-ink-3">You said: {s.note}</p>}
      {who && <p className="mt-1.5 text-[13px] text-ink-3">{who} has this as a task{s.task.status !== 'open' && ', and it is finished'}</p>}
      <div className="-ml-2 mt-2 flex flex-wrap gap-1">
        {!s.answer && <button type="button" disabled={busy} onClick={() => say('doing')} className="btn-quiet btn-sm">I will do it</button>}
        {!s.task && !['done', 'no'].includes(s.answer) && <button type="button" disabled={busy} onClick={onGive} className="btn-quiet btn-sm">Give it to somebody</button>}
        {s.answer === 'doing' && <button type="button" disabled={busy} onClick={() => say('done')} className="btn-quiet btn-sm">Mark as done</button>}
        {!s.answer && <button type="button" disabled={busy} onClick={refuse} className="btn-quiet btn-sm">Not this</button>}
        {['done', 'no'].includes(s.answer) && <button type="button" disabled={busy} onClick={() => say(s.task ? 'doing' : '')} className="btn-quiet btn-sm">Undo</button>}
      </div>
    </li>
  );
}

function Question({ why }) {
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState(null);
  const ask = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      setAnswer({ question, ...(await aiAPI.ask(question)).data.data });
      setQuestion('');
    } catch (err) {
      toast.error(errorText(err, 'The AI did not answer. Try again.'));
    }
    setBusy(false);
  };
  return (
    <Card title="Ask about the company" description="It answers from the same figures. Answers are not kept">
      <form onSubmit={ask} className="flex flex-wrap gap-2">
        <input required aria-label="Your question" maxLength={500} placeholder="Can we afford one more developer?" value={question} onChange={(e) => setQuestion(e.target.value)} className="input min-w-0 flex-1 basis-60" />
        <button disabled={busy || !question.trim()} className="btn-primary">{busy ? 'Thinking…' : 'Ask'}</button>
      </form>
      {answer && (
        <div className="mt-4 space-y-3" role="status">
          <p className="font-semibold">{answer.question}</p>
          <p className="whitespace-pre-wrap break-words text-ink-2">{answer.text}</p>
          <Feedback key={answer.use} id={answer.use} why={why} forAll />
        </div>
      )}
    </Card>
  );
}

function Sent({ onClose }) {
  const [text, setText] = useState('Loading…');
  useEffect(() => {
    aiAPI.figures().then((res) => setText(JSON.stringify(res.data.data, null, 1).replace(/[{}[\]"]|,$/gm, (c) => (c === '[' || c === ']' ? c : '')).replace(/^\s*[[\]]?\s*\n/gm, ''))).catch(() => setText('Could not load the figures.'));
  }, []);
  return <SidePanel title="What the AI gets to see" onClose={onClose}><p className="mb-4 text-ink-2">Exactly this, with your notes about the company and your answers to earlier suggestions. Names of clients and projects are codes, and salaries are only there as totals.</p><pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-canvas p-4 text-[12px]">{text}</pre></SidePanel>;
}

export default function CompanyAnalysis() {
  const ai = useAi();
  const { data, failed, busy, load, run } = useRecords(() => aiAPI.analysis());
  const [giving, setGiving] = useState(null);
  const [sent, setSent] = useState(false);
  const running = data?.latest?.status === 'running' && Date.now() - new Date(data.latest.createdAt) < 15 * 60 * 1000;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => load(true), 4000);
    return () => clearInterval(timer);
  }, [running, load]);
  if (failed) return <LoadError what="the analysis" onRetry={load} />;
  if (!data) return <PageLoading />;
  if (!data.ready || !data.on) return <Card><Empty title={data.ready ? 'The analysis is switched off' : 'The AI is not switched on yet'} action={<Link href="/ai" className="btn-secondary">Open AI help</Link>}>{data.ready ? 'You can switch it on under AI help.' : 'AI help says what is needed.'}</Empty></Card>;
  const [now, ...older] = data.list;
  const figureOf = (key) => data.figures.find((f) => f.key === key);
  const start = () => run(() => aiAPI.analyse());
  const button = <button type="button" disabled={busy || running} onClick={start} className="btn-primary"><RefreshCw size={16} strokeWidth={1.5} className={running ? 'animate-spin' : ''} /> {running ? 'Reading the figures…' : 'New analysis'}</button>;
  const open = older.flatMap((a) => a.suggestions).filter((s) => s.answer === 'doing');
  const row = (s) => <Suggestion key={s._id} suggestion={s} figure={figureOf(s.figure)} busy={busy} run={run} onGive={() => setGiving(s)} />;
  return (
    <>
      <PageHeader title="Analysis" description={<>Claude reads the figures of these pages and says what they mean.{data.weekly && ' You get a new one every Monday.'} <button type="button" onClick={() => setSent(true)} className="link">What it gets to see</button></>} actions={now && button} />
      {sent && <Sent onClose={() => setSent(false)} />}
      {giving && (
        <RecordForm
          title="Give it to somebody"
          description="It becomes a task on their to-do list. They do not see the analysis"
          submitLabel="Give the task"
          initial={{ person: '', title: giving.title, details: giving.step, due: '' }}
          onClose={() => setGiving(null)}
          onSave={async (f) => { await aiAPI.giveTask(giving._id, f); toast.success('They have it as a task'); await load(true); }}
          sections={[{ fields: [
            { name: 'person', label: 'Who', required: true, options: [['', 'Choose somebody'], ...data.staff.map((p) => [p._id, p.name])] },
            { name: 'due', label: 'Needed by', type: 'date', optional: true, min: data.today },
            { name: 'title', label: 'What has to be done', required: true, wide: true, maxLength: 200 },
            { name: 'details', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
          ] }]}
        />
      )}
      <div className="space-y-6">
        {data.latest?.status === 'failed' && <p role="alert" className="rounded-lg bg-bad-tint px-4 py-3 font-medium text-bad">The last try did not work. {data.latest.error}</p>}
        {!now ? <Card><Empty title={running ? 'The first analysis is being made' : 'No analysis yet'} action={button}>{running ? 'This can take a few minutes. You can leave this page.' : 'It takes a few minutes and costs a few cents.'}</Empty></Card> : (
          <>
            <section className="card p-5 md:p-6">
              <div className="flex flex-wrap items-center gap-3"><Direction value={now.direction} /><span className="text-[13px] text-ink-3">{formatMoment(now.createdAt)}</span></div>
              <p className="mt-3 max-w-3xl text-[16px] leading-7">{now.summary}</p>
            </section>
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Card title="Why" flush>
                <ul className="divide-y divide-line">
                  {now.points.map((p) => (
                    <li key={p._id} className="px-5 py-4">
                      <div className="flex items-start justify-between gap-4"><h3 className="text-[15px] font-semibold">{p.title}</h3><Badge tone={TONES[p.tone][0]} dot>{TONES[p.tone][1]}</Badge></div>
                      <p className="mt-1 text-ink-2">{p.text}</p>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card title="What you could do" flush>{now.suggestions.length ? <ul className="divide-y divide-line">{now.suggestions.map(row)}</ul> : <Empty title="No suggestions this time" />}</Card>
            </div>
            {open.length > 0 && <Card title="Still being done" description="From earlier analyses" flush><ul className="divide-y divide-line">{open.map(row)}</ul></Card>}
            {now.missing.length > 0 && <Card title="What would make this more certain"><ul className="list-disc space-y-1.5 pl-5 text-ink-2">{now.missing.map((m) => <li key={m}>{m}</li>)}</ul></Card>}
            <Question why={ai?.why || []} />
            {older.length > 0 && (
              <Card title="Earlier analyses" flush>
                <ul className="divide-y divide-line">
                  {older.map((a) => <li key={a._id}><details className="px-5 py-3.5"><summary className="flex cursor-pointer flex-wrap items-center gap-3"><span className="w-28 text-ink-3">{shortDate(a.createdAt)}</span><Direction value={a.direction} /></summary><p className="mt-2 max-w-3xl text-ink-2">{a.summary}</p></details></li>)}
                </ul>
              </Card>
            )}
          </>
        )}
      </div>
    </>
  );
}
