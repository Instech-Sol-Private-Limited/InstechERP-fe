'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Plus } from 'lucide-react';
import { requestsAPI } from '../../lib/api';
import { formatDay, localToday, plural, shortDate } from '../../lib/people';
import { DESK_NAMES, EMPLOYEE_TOPICS, STAFF_TOPICS } from '../../lib/requests';
import { useRecords } from '../../hooks/useRecords';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, LoadError, Loading, PageHeader, Person, SearchInput, Segmented } from '../ui';
import ReplyForm from './ReplyForm';
import Thread from './Thread';

// The template for what an employee asks for.
const LETTERS = { employment_letter: 'employment-letter', experience_letter: 'experience-letter', salary_certificate: 'salary-certificate' };

function PeopleField({ people, chosen, onChange }) {
  const [query, setQuery] = useState('');
  const shown = people.filter((p) => `${p.employeeName} ${p.department || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  const all = shown.length > 0 && shown.every((p) => chosen.includes(p._id));
  const toggle = (id) => onChange(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  const toggleAll = () => onChange(all ? chosen.filter((id) => !shown.some((p) => p._id === id)) : [...new Set([...chosen, ...shown.map((p) => p._id)])]);
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] text-ink-2">Who{chosen.length > 0 && <span className="text-ink-3">, {chosen.length} chosen</span>}</legend>
      <SearchInput value={query} onChange={setQuery} placeholder="Search name or department" className="sm:w-full" />
      <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-line">
        {shown.length > 1 && <label className="flex items-center gap-2.5 border-b border-line px-3 py-2 font-medium"><input type="checkbox" checked={all} onChange={toggleAll} /> {query ? 'Everyone found' : 'Everyone'}</label>}
        {shown.map((p) => <label key={p._id} className="flex items-center gap-2.5 px-3 py-2"><input type="checkbox" checked={chosen.includes(p._id)} onChange={() => toggle(p._id)} /> {p.employeeName}{p.department && <span className="text-[13px] text-ink-3">{p.department}</span>}</label>)}
        {!shown.length && <p className="px-3 py-4 text-ink-3">Nobody found</p>}
      </div>
    </fieldset>
  );
}

function Status({ request: r }) {
  if (r.status === 'done') return <Badge tone="good" dot>Finished</Badge>;
  if (r.status === 'cancelled') return <Badge>Closed</Badge>;
  if (r.status === 'with_staff') return <Badge tone="warn" dot>Waiting for you</Badge>;
  return <Badge tone={r.late ? 'bad' : 'info'} dot>{r.late ? 'Late' : 'With the employee'}</Badge>;
}

// Requests between employees and one department. `desk` is hr or accounts.
export default function DeskPanel({ desk }) {
  const name = DESK_NAMES[desk];
  const { data, failed, load } = useRecords(() => requestsAPI.list(desk));
  const [view, setView] = useState('with_staff');
  const [open, setOpen] = useState(null); // { what: 'new' | 'reply' | 'done' | 'cancelled', request }
  const changed = () => {
    load();
    window.dispatchEvent(new Event('requests-changed'));
  };
  const topics = Object.fromEntries([...STAFF_TOPICS, ...EMPLOYEE_TOPICS[desk]]);
  const of = (status) => (data?.open || []).filter((r) => r.status === status);
  const rows = view === 'closed' ? data?.closed : of(view).sort((a, b) => Number(b.late) - Number(a.late));
  const close = () => setOpen(null);
  const { what, request } = open || {};
  if (failed) return <LoadError what="the requests" onRetry={load} />;
  return (
    <>
      <PageHeader title="Employee requests" description={`What ${name} asks employees for, and what employees ask ${name}`} actions={<button type="button" disabled={!data} onClick={() => setOpen({ what: 'new' })} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Ask an employee</button>} />
      {what === 'new' && (
        <RecordForm
          title="Ask an employee"
          description="They get a notification and answer in their portal. Each person has their own request"
          submitLabel="Send"
          initial={{ employees: [], topic: 'document', title: '', dueDate: '', text: '', link: '' }}
          onClose={close}
          onSave={async (form) => {
            if (!form.employees.length) { toast.error('Choose at least one person'); return false; }
            const res = await requestsAPI.send(desk, form);
            toast.success(`Sent to ${plural(res.data.data.sent, 'person', 'people')}`);
            setView('with_employee');
            changed();
            return true;
          }}
          sections={[{ fields: [
            { name: 'employees', wide: true, render: (form, set) => <PeopleField people={data.people} chosen={form.employees} onChange={(employees) => set({ employees })} /> },
            { name: 'topic', label: 'What kind', options: STAFF_TOPICS },
            { name: 'dueDate', label: 'Needed by', type: 'date', min: localToday(), optional: true },
            { name: 'title', label: 'What do you need', required: true, wide: true, maxLength: 120, placeholder: desk === 'hr' ? 'Copy of your CNIC' : 'Receipt for the July travel expense' },
            { name: 'text', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 1000 },
            { name: 'link', label: 'Link to a file', type: 'url', wide: true, optional: true, maxLength: 500, placeholder: 'https://' },
          ] }]}
        />
      )}
      {request && (
        <ReplyForm
          title={{ reply: `Reply to ${request.employee?.employeeName}`, done: 'Finish this request', cancelled: 'Close without finishing' }[what]}
          description={request.title}
          submitLabel={{ reply: 'Send', done: 'Finish', cancelled: 'Close request' }[what]}
          needed={what === 'reply'}
          onClose={close}
          onSave={async (form) => {
            await (what === 'reply' ? requestsAPI.reply(desk, request._id, form) : requestsAPI.close(desk, request._id, { ...form, status: what }));
            toast.success({ reply: 'Sent', done: 'Request finished', cancelled: 'Request closed' }[what]);
            changed();
          }}
        />
      )}
      <div className="space-y-4">
        <Segmented label="Which requests" value={view} onChange={setView} items={[['with_staff', `For you${data ? ` (${of('with_staff').length})` : ''}`], ['with_employee', `With employees${data ? ` (${of('with_employee').length})` : ''}`], ['closed', 'Finished']]} />
        <Card flush>
          {!data ? <Loading /> : !rows.length ? (
            <Empty title={{ with_staff: 'Nothing waiting for you', with_employee: 'No employee owes you an answer', closed: 'Nothing finished yet' }[view]}>{view === 'closed' ? 'The last 100 finished requests are kept here.' : 'Ask for a document, a detail or a confirmation, and follow the answer here.'}</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r._id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                  <div className="min-w-0 flex-1 basis-64">
                    <Person name={r.employee?.employeeName || 'Former employee'} detail={r.employee?.designation} />
                    <p className="mt-2 break-words font-medium">{r.title}</p>
                    <p className="text-[13px] text-ink-3">{[topics[r.topic], r.askedBy === 'staff' ? `asked by ${r.createdBy?.name || 'a former user'}` : 'asked by the employee', shortDate(r.createdAt), r.dueDate && `needed by ${formatDay(r.dueDate)}`].filter(Boolean).join(', ')}</p>
                    <Thread request={r} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Status request={r} />
                    {view === 'with_staff' && !r.own && LETTERS[r.topic] && r.employee && <Link href={`/documents?about=employee&record=${r.employee._id}&template=${LETTERS[r.topic]}`} className="btn-secondary btn-sm">Write it</Link>}
                    {view !== 'closed' && (r.own ? <span className="text-[13px] text-ink-3">Your own, someone else handles it</span> : (
                      <>
                        <button type="button" onClick={() => setOpen({ what: 'cancelled', request: r })} className="btn-quiet btn-sm">Close</button>
                        <button type="button" onClick={() => setOpen({ what: 'reply', request: r })} className="btn-secondary btn-sm">Reply</button>
                        {view === 'with_staff' && <button type="button" onClick={() => setOpen({ what: 'done', request: r })} className="btn-primary btn-sm">Finish</button>}
                      </>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
