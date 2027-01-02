'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowRight, ArrowUp, Copy, RotateCcw, Sparkles, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useAi } from '../../hooks/useAi';
import { actionsFor } from '../../lib/actions';
import { handOver, pageText } from '../../lib/ai';
import { aiAPI } from '../../lib/api';
import { errorText } from '../../lib/people';
import { useLeave } from '../SidePanel';
import { useDialog } from '../useDialog';
import { IconButton } from '../ui';
import AnswerText from './AnswerText';
import Feedback from './Feedback';

const ABOUT_RECORD = ['Sum this up', 'What should happen next?', 'What is missing here?'];
const ABOUT_PAGE = ['What needs attention here?', 'Sum up this page', 'How does this page work?'];
// What helps most with a record that is open, by the start of the address. A tab comes before the page it is on.
const BY_RECORD = [
  ['/accounts?tab=invoices', ['Write a friendly payment reminder', 'Write a firm last reminder']],
  ['/accounts?tab=bills', ['Is anything odd about this bill?']],
  ['/bd?tab=leads', ['Write a short follow-up message', 'How do we win this client?']],
  ['/bd', ['Write a short follow-up message']],
  ['/hr?tab=recruitment', ['Write eight interview questions for this', 'Write a kind rejection email']],
  ['/hr?tab=employees', ['What should HR do for this person next?']],
  ['/development?tab=bugs', ['Write steps to find the cause', 'Explain this to the client in simple words']],
  ['/development', ['Split this into small tasks with estimates']],
  ['/delivery', ['Write an update for the client', 'What are the risks here?']],
  ['/dashboard/projects', ['Write an update for the client', 'What are the risks here?']],
  ['/management', ['Write an answer to this']],
  ['/portal', ['Explain this to me step by step']],
];
// Two questions that fit the department, by the start of the address.
const BY_PLACE = [
  ['/accounts', ['Which invoices are late, and who should we remind?', 'What do we have to pay in the next two weeks?']],
  ['/bd', ['Which leads should be followed up first?', 'How many proposals became clients?']],
  ['/delivery', ['Which projects are at risk, and why?', 'Who has too much work?']],
  ['/dashboard/projects', ['Which projects are at risk, and why?']],
  ['/dashboard/pm', ['Who has too much work?']],
  ['/development', ['What blocks the team today?', 'Which bugs are the most urgent?']],
  ['/hr', ['Who is on leave this week?', 'Whose probation ends soon?']],
  ['/founder', ['What got better and what got worse?', 'Which client matters most right now?']],
  ['/dashboard/expenses', ['Where does most of the money go?']],
  ['/dashboard/approvals', ['What waits the longest?']],
  ['/management', ['Write my weekly report from what was recorded', 'Which reports still need an answer?']],
  ['/dashboard', ['What needs my attention today?', 'Which projects are late?']],
  ['/portal', ['What should I do first today?', 'How many leave days do I have left?']],
  ['/tasks', ['What should I do first?']],
];

// What the AI prepared: the person opens it in the real form, checks it and saves or sends it there.
function Prepared({ form, onOpen }) {
  return (
    <section aria-label={`Prepared: ${form.label}`} className="rounded-xl border border-brand/40 bg-brand-tint/40 p-3.5">
      <p className="font-semibold">{form.label}</p>
      <p className="mt-1 max-h-44 overflow-y-auto whitespace-pre-wrap break-words text-ink-2">{form.details}</p>
      <button type="button" onClick={onOpen} className="btn-primary btn-sm mt-3">Open the form <ArrowRight size={15} strokeWidth={1.75} /></button>
      <p className="mt-2 text-[13px] text-ink-3">Nothing is saved or sent until you do it there.</p>
    </section>
  );
}

function Panel({ subject, setSubject, turns, setTurns, first, groups, href, title, why, onClose }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const ai = useAi();
  const [closing, leave] = useLeave(onClose);
  const ref = useDialog(leave);
  const end = useRef(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [failure, setFailure] = useState('');
  const pages = useMemo(() => groups.flatMap((g) => g.items.map((i) => ({ href: i.href, label: `${g.name}: ${i.label}` }))), [groups]);
  const hrefs = useMemo(() => new Set(pages.map((p) => p.href)), [pages]);

  // Writing a document starts with a template, so it has its own AI help.
  const forms = useMemo(() => (ai?.fill && user ? actionsFor(user).filter((a) => !a.href.startsWith('/documents')).map(({ href: to, label }) => ({ href: to, label })) : []), [ai, user]);
  const openForm = (form) => {
    handOver(form.href, form.details);
    onClose();
    router.push(form.href);
  };

  const ask = async (question) => {
    if (!question.trim() || busy) return;
    setBusy(question);
    setText('');
    setFailure('');
    const page = { href, path: pathname, title: subject?.title ? `${title}: ${subject.title}` : title, text: subject?.text ?? pageText(document.getElementById('content')) };
    try {
      const { data: { data } } = await aiAPI.question({ question, page, pages, forms, earlier: turns.map((t) => ({ question: t.question, answer: t.answer })) });
      setTurns((now) => [...now, { id: data.use, question, answer: data.text, forms: data.forms || [], read: [...(data.page ? [subject?.title || 'This page'] : []), ...data.read] }]);
    } catch (err) {
      setFailure(errorText(err, 'The AI did not answer. Check your connection and try again.'));
      setText(question);
    }
    setBusy('');
  };
  // A question that was typed in the search is asked at once.
  const asked = useRef(false);
  useEffect(() => {
    if (first && !asked.current) { asked.current = true; ask(first); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [turns.length, busy, failure]);

  const ideas = subject ? [...((BY_RECORD.find(([start]) => href.startsWith(start)) || BY_RECORD.find(([start]) => pathname.startsWith(start)))?.[1] || []), ...ABOUT_RECORD] : [...(BY_PLACE.find(([start]) => pathname.startsWith(start))?.[1] || []), ...ABOUT_PAGE].slice(0, 5);
  const copy = (value) => navigator.clipboard.writeText(value.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')).then(() => toast.success('Copied'), () => toast.error('Could not copy that'));
  return (
    <div className={`fixed inset-0 z-[70] flex justify-end bg-ink/30 ${closing ? 'animate-fade-out' : 'animate-fade'}`} onMouseDown={(e) => e.target === e.currentTarget && leave()}>
      <section ref={ref} role="dialog" aria-modal="true" aria-label="Ask AI" tabIndex={-1} className={`flex h-full w-full max-w-[460px] flex-col bg-surface shadow-float focus:outline-none ${closing ? 'animate-drawer-out' : 'animate-drawer'}`}>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-lg font-semibold leading-7"><Sparkles size={18} strokeWidth={1.75} className="text-brand" /> Ask AI</h2>
          <div className="-mr-2 flex items-center">
            {turns.length > 0 && <IconButton icon={RotateCcw} label="Start again" disabled={!!busy} onClick={() => { setTurns([]); setFailure(''); }} />}
            <IconButton icon={X} label="Close Ask AI" onClick={leave} />
          </div>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {!turns.length && !busy && (
            <>
              <p className="text-ink-2">Ask about this page or anything else you can open in the ERP. It answers, writes texts and finds pages.{forms.length > 0 && ' It can also prepare a form or an email, such as “Request leave for Friday”. You check it and send it yourself.'}</p>
              <ul className="space-y-2">
                {ideas.map((q) => <li key={q}><button type="button" onClick={() => ask(q)} className="w-full rounded-lg border border-line-2 bg-surface px-3.5 py-2.5 text-left font-medium transition-colors hover:border-brand hover:bg-brand-tint">{q}</button></li>)}
              </ul>
            </>
          )}
          {turns.map((t, i) => (
            <div key={t.id} className="space-y-2.5">
              <p className="ml-10 w-fit max-w-full justify-self-end whitespace-pre-wrap break-words rounded-xl bg-canvas px-3.5 py-2 font-medium">{t.question}</p>
              <AnswerText text={t.answer} hrefs={hrefs} onLeave={leave} />
              {t.forms.map((f, n) => <Prepared key={n} form={f} onOpen={() => openForm(f)} />)}
              {t.read.length > 0 && <p className="text-[13px] text-ink-3">Read: {t.read.join('; ')}</p>}
              <div className="flex items-start gap-1">
                <div className="min-w-0 flex-1"><Feedback id={t.id} why={why} /></div>
                <IconButton icon={Copy} label="Copy the answer" className="h-8 w-8" onClick={() => copy(t.answer)} />
              </div>
              {i < turns.length - 1 && <hr className="border-line" />}
            </div>
          ))}
          {busy && (
            <div className="space-y-2.5">
              <p className="ml-10 w-fit max-w-full whitespace-pre-wrap break-words rounded-xl bg-canvas px-3.5 py-2 font-medium">{busy}</p>
              <p role="status" className="flex items-center gap-2 text-ink-3"><Sparkles size={15} strokeWidth={1.75} className="animate-pulse text-brand" /> Looking it up…</p>
            </div>
          )}
          {failure && <p role="alert" className="rounded-lg bg-bad-tint px-3 py-2 font-medium text-bad">{failure}</p>}
          <div ref={end} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="border-t border-line px-5 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3.5">
          <div className="mb-2 flex items-center gap-2 text-[13px] text-ink-3">
            <span className="min-w-0 truncate">About: <span className="font-medium text-ink-2">{subject?.title || title || 'this page'}</span></span>
            {subject && <button type="button" onClick={() => setSubject(null)} className="link shrink-0">Ask about the page</button>}
          </div>
          <div className="flex items-end gap-2">
            <textarea data-autofocus aria-label="Your question" rows={2} maxLength={2000} placeholder="Ask anything" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(text); } }} className="input min-h-[60px] resize-none" />
            <button type="submit" aria-label="Ask" disabled={!!busy || !text.trim()} className="btn-primary w-11 px-0 sm:w-10"><ArrowUp size={18} strokeWidth={2} /></button>
          </div>
          <p className="mt-2 text-[12px] text-ink-3">The AI can be wrong. Check what matters.</p>
        </form>
      </section>
    </div>
  );
}

// The assistant on every page. `lib/ai.js` opens it: from the top bar, from a record, or with a question from the search.
export default function AskAi({ groups, href, title, why }) {
  const [open, setOpen] = useState(null); // { question }
  const [subject, setSubject] = useState(null);
  const [turns, setTurns] = useState([]);
  useEffect(() => {
    const onAsk = ({ detail }) => {
      setSubject(detail.text ? { title: detail.title, text: detail.text } : null);
      setOpen({ question: detail.question || '' });
    };
    window.addEventListener('ask-ai', onAsk);
    return () => window.removeEventListener('ask-ai', onAsk);
  }, []);
  if (!open) return null;
  return <Panel subject={subject} setSubject={setSubject} turns={turns} setTurns={setTurns} first={open.question} groups={groups} href={href || ''} title={title} why={why} onClose={() => setOpen(null)} />;
}
