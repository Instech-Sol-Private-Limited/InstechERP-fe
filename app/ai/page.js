'use client';

import Link from 'next/link';
import { Bug, CalendarCheck, FileText, FormInput, ListChecks, ListTree, MessageCircleQuestion, PencilLine, Scale, Send, Sparkles, TrendingUp } from 'lucide-react';
import Lessons from '../../components/ai/Lessons';
import { Card, LoadError, PageHeader, PageLoading, Stat, Stats } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { useAi } from '../../hooks/useAi';
import { useRecords } from '../../hooks/useRecords';
import { openAskAi } from '../../lib/ai';
import { aiAPI } from '../../lib/api';
import { isPortalUser, runsBd, runsProjects, worksInDevelopment } from '../../lib/roles';

const share = (value) => (value === null ? '—' : `${value}%`);
const before = (value) => (value === null ? 'No figure for last month' : `${value}% last month`);

// Where to find it: [icon, what, where, the switch it needs, a second one or who it is for].
const WAYS = [
  [MessageCircleQuestion, 'Ask a question', 'Press Ask AI at the top of any page, or in a record you opened. You can also type a question in the search.', 'ask'],
  [CalendarCheck, 'Plan your day', 'Press Plan my day on your home page to see what matters most today.', 'ask'],
  [Send, 'Prepare a request or an email', 'Tell Ask AI what you need, such as leave on Friday. It fills in the form, and you check and send it.', 'fill', 'ask'],
  [FormInput, 'Fill in a form', 'Press Fill in from a text at the top of a form and paste an email, a chat or your notes, or choose a PDF or Word file.', 'fill'],
  [PencilLine, 'Write or improve a text', 'Press AI help next to a longer text, in emails, requests and forms.', 'text'],
  [ListChecks, 'Turn a meeting into to-dos', 'Press From a text on your to-do list and paste the notes or a chat. You choose which ones to add.', 'fill'],
  [FileText, 'Check a document', 'Press AI help in a letter, contract or proposal to find what is missing or unclear.', 'document', (u) => !isPortalUser(u) || u.role === 'bd'],
  [Scale, 'Check a request', 'Press Check with the policies on a leave or an expense that waits for your answer. It shows the rule, and you decide.', 'ask', (u) => !isPortalUser(u)],
  [ListTree, 'Plan a project and tell the client', 'In a project, press Tasks from the scope, or Write it for the client in the weekly update.', 'fill', runsProjects],
  [Bug, 'Find a bug that is known already', 'Press Is it known already? before you report a bug.', 'ask', worksInDevelopment],
  [TrendingUp, 'Learn what wins proposals', 'On the BD Results page, press What can we learn from this?', 'ask', runsBd],
];

export default function AiPage() {
  const ai = useAi();
  const { user } = useAuth();
  const { data, failed, busy, load, run } = useRecords(() => aiAPI.get());
  if (failed) return <LoadError what="the AI help" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { ready, full, mine, company, results: { now, before: then } } = data;
  const ways = WAYS.filter(([, , , ...needs]) => needs.every((n) => (typeof n === 'function' ? n(user) : ai?.[n])));
  return (
    <>
      <PageHeader description="It learns from what you change and what you tell it." actions={full && <Link href="/dashboard/ai" className="btn-secondary">Use, cost and settings</Link>} />
      <div className="space-y-6">
        {!ready && <p className="rounded-lg bg-warn-tint px-5 py-4 font-medium text-warn">{full ? <>The AI is not switched on yet. <Link href="/dashboard/ai" className="underline">See how</Link></> : 'The AI is not switched on yet. The Super Admin has to set it up first.'}</p>}
        {ready && ai && !ways.length && <p className="rounded-lg bg-warn-tint px-5 py-4 font-medium text-warn">The AI is switched off for you. Ask the Super Admin.</p>}
        {ways.length > 0 && (
          <Card title="What it can do for you" action={ai.ask && <button type="button" onClick={() => openAskAi()} className="btn-primary btn-sm"><Sparkles size={15} strokeWidth={1.75} /> Ask AI</button>}>
            <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {ways.map(([Icon, what, where]) => (
                <li key={what} className="flex gap-3">
                  <Icon size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-brand" />
                  <span><span className="block font-semibold">{what}</span><span className="block text-ink-2">{where}</span></span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {(now.asked > 0 || then.asked > 0) && (
          <Stats columns={3}>
            <Stat label="Asked this month" value={now.asked} note={`${then.asked} last month`} />
            <Stat label="Texts you used" value={share(now.used)} note={before(then.used)} />
            <Stat label="Left as it was" value={share(now.kept)} note={now.kept === null && then.kept === null ? 'Counted when you send or save it' : before(then.kept)} />
          </Stats>
        )}
        <Lessons lessons={mine} busy={busy} run={run} />
        {!full && company.length > 0 && <Lessons forAll lessons={company} canChange={false} busy={busy} run={run} />}
      </div>
    </>
  );
}
