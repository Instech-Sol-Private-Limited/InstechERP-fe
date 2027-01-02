'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, EyeOff } from 'lucide-react';
import { surveysAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { SCALE } from '../../lib/growth';
import { errorText, shortDate } from '../../lib/people';
import { Card, Empty, LoadError, Loading } from '../ui';

const box = (on) => `cursor-pointer rounded-lg border font-medium transition-colors focus-within:ring-2 focus-within:ring-brand ${on ? 'border-brand bg-brand-tint text-brand' : 'border-line-2 hover:border-ink-3'}`;

function Numbers({ name, from, to, value, onChange, low, high, names }) {
  const list = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return (
    <div className="max-w-xl">
      <div className={`grid gap-1.5 ${to > 5 ? 'grid-cols-6 sm:grid-cols-11' : 'grid-cols-5'}`}>
        {list.map((n) => (
          <label key={n} title={names?.[n - from]} className={`relative flex h-11 items-center justify-center ${box(value === n)}`}>
            <input type="radio" name={name} checked={value === n} onChange={() => onChange(n)} aria-label={names ? `${n}, ${names[n - from]}` : String(n)} className="absolute opacity-0" /> {n}
          </label>
        ))}
      </div>
      <p className="mt-1.5 flex justify-between gap-4 text-[13px] text-ink-3"><span>{from}: {low}</span><span className="text-right">{to}: {high}</span></p>
    </div>
  );
}

function Question({ question: q, number, value, onChange }) {
  return (
    <fieldset className="min-w-0 border-t border-line pt-5">
      <legend className="float-left mb-3 w-full break-words font-medium"><span className="text-ink-3">{number}.</span> {q.text}</legend>
      <div className="clear-both">
        {q.kind === 'scale' && <Numbers name={q._id} from={1} to={5} value={value} onChange={onChange} low={SCALE[0].toLowerCase()} high={SCALE[4].toLowerCase()} names={SCALE} />}
        {q.kind === 'recommend' && <Numbers name={q._id} from={0} to={10} value={value} onChange={onChange} low="not at all likely" high="extremely likely" />}
        {q.kind === 'choice' && <div className="flex flex-wrap gap-2">{q.options.map((o, i) => <label key={o} className={`relative flex min-h-[44px] items-center px-4 ${box(value === i)}`}><input type="radio" name={q._id} checked={value === i} onChange={() => onChange(i)} className="absolute opacity-0" /> {o}</label>)}</div>}
        {q.kind === 'text' && <><textarea aria-label={q.text} className="input max-w-xl" rows={3} maxLength={1000} value={value || ''} onChange={(e) => onChange(e.target.value)} /><p className="mt-1.5 text-[13px] text-ink-3">HR reads this word for word. Leave out names and details that show who you are.</p></>}
      </div>
    </fieldset>
  );
}

function Form({ survey, onDone }) {
  const [answers, setAnswers] = useState({});
  const [saving, setSaving] = useState(false);
  const any = Object.values(answers).some((v) => (typeof v === 'string' ? v.trim() : v !== undefined));
  const send = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await surveysAPI.answer(survey._id, answers);
      toast.success('Thank you for your answers');
      onDone();
    } catch (err) {
      toast.error(errorText(err, 'Could not send your answers. Please try again.'));
      setSaving(false);
    }
  };
  return (
    <form onSubmit={send} className="space-y-6">
      {survey.note && <p className="max-w-2xl whitespace-pre-line break-words text-ink-2">{survey.note}</p>}
      <div className="max-w-2xl rounded-lg bg-canvas px-4 py-3">
        <p className="flex items-center gap-2 font-medium"><EyeOff size={16} strokeWidth={1.75} className="shrink-0 text-brand" aria-hidden="true" /> Your answers are anonymous</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-ink-2 marker:text-ink-3">
          <li>Numbers are saved as totals and texts in no order of time, all without your name or department.</li>
          <li>The ERP remembers who took part, apart from the answers, so that you answer once and get a reminder only if you have not.</li>
          <li>HR sees results after the last day, and only if at least 5 people answered.</li>
          <li>You cannot change your answers later, because nobody can find them again.</li>
        </ul>
      </div>
      {survey.questions.map((q, i) => <Question key={q._id} question={q} number={i + 1} value={answers[q._id]} onChange={(v) => setAnswers((a) => ({ ...a, [q._id]: v }))} />)}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-5">
        <button disabled={saving || !any} className="btn-primary">{saving ? 'Sending…' : 'Send my answers'}</button>
        <p className="text-[13px] text-ink-3">You can leave out any question.</p>
      </div>
    </form>
  );
}

// Open surveys of this person. Once answered, only that is known.
export default function MySurveys() {
  const { data, failed, load } = useRecords(surveysAPI.mine);
  if (failed) return <LoadError what="the surveys" onRetry={load} />;
  if (!data) return <Card flush><Loading /></Card>;
  if (!data.length) return <Card flush><Empty title="Nothing to answer">When the company asks for your opinion, the survey shows up here. It is always anonymous.</Empty></Card>;
  return (
    <div className="space-y-6">
      {[...data].sort((a, b) => a.answered - b.answered).map((s) => (
        <Card key={s._id} title={s.title} description={`Open until ${shortDate(s.closesOn)}`}>
          {s.answered ? <p className="flex items-center gap-2 text-ink-2"><CheckCircle2 size={18} strokeWidth={1.75} className="shrink-0 text-brand" aria-hidden="true" /> You have answered this survey. Thank you.</p> : <Form survey={s} onDone={load} />}
        </Card>
      ))}
    </div>
  );
}
