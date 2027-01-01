'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarPlus, Clock } from 'lucide-react';
import { meetingsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { cityOf, hoursLine } from '../../lib/meetings';
import { Card, Empty, LoadError, PageHeader, PageLoading, Tabs } from '../ui';
import Agenda from './Agenda';
import MeetingView from './MeetingView';
import { BookForm, BusyForm, CloseForm, EditForm, HoursForm, MoveForm } from './forms';

// Meetings with the founder: the whole calendar for the founder, their own meetings for everybody else.
export default function MeetingsPanel() {
  const { data, failed, busy, load, run } = useRecords(meetingsAPI.list);
  const router = useRouter();
  const params = useSearchParams();
  const openId = params.get('open');
  const [show, setShow] = useState('next');
  const [form, setForm] = useState(null);
  const [lead, setLead] = useState('');
  const open = (id) => router.push(id ? `/meetings?open=${id}` : '/meetings', { scroll: false });
  const close = () => setForm(null);
  const book = () => { setLead(''); setForm('book'); };
  useAddParam(() => { setLead(params.get('lead') || ''); setForm('book'); });
  const wantsHours = params.get('hours') === '1';
  useEffect(() => {
    if (!wantsHours) return;
    setForm('hours');
    router.replace('/meetings', { scroll: false });
  }, [wantsHours, router]);

  if (failed) return <LoadError what="the meetings" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { founder, bookable, host, setting } = data;
  const now = new Date(data.now);
  const coming = (m) => ['asked', 'booked'].includes(m.status) && new Date(m.end) > now;
  const next = data.meetings.filter(coming);
  const before = data.meetings.filter((m) => !coming(m));
  const opened = data.meetings.find((m) => m._id === openId);
  const canBook = !founder && bookable;
  const blocked = (show === 'next' && setting?.busy) || [];
  const shown = show === 'next' ? next : before;

  let description = bookable ? `Times are in ${cityOf(data.zone)} time` : `${host} has not chosen any free hours yet, so nobody can book`;
  if (founder) description = bookable ? `People can book you ${hoursLine(setting.hours)}` : undefined;
  return (
    <>
      <PageHeader
        title="Meetings"
        description={description}
        actions={founder ? (
          <>
            <button type="button" onClick={() => setForm('busy')} className="btn-secondary">Block time</button>
            <button type="button" onClick={() => setForm('hours')} className={bookable ? 'btn-secondary' : 'btn-primary'}><Clock size={16} strokeWidth={1.75} /> My free hours</button>
          </>
        ) : canBook && <button type="button" onClick={book} className="btn-primary"><CalendarPlus size={16} strokeWidth={1.75} /> Book a meeting</button>}
      />
      <Tabs label="Which meetings" className="mb-5" value={show} onChange={setShow} items={[['next', 'Coming up', next.length], ['before', 'Earlier and called off', before.length]]} />
      {shown.length || blocked.length ? <Agenda meetings={shown} busy={blocked} data={data} newest={show === 'before'} onOpen={open} onUnblock={(id) => run(() => meetingsAPI.unblock(id), 'This time is free again')} /> : (
        <Card flush>
          {show === 'before' ? <Empty title="No earlier meetings" /> : founder && !bookable ? (
            <Empty title="Choose the days and times that suit you" icon={Clock} action={<button type="button" onClick={() => setForm('hours')} className="btn-primary">Choose my free hours</button>}>The BD team books client meetings in them, and your managers book talks. Nobody can book you before that.</Empty>
          ) : (
            <Empty title="No meetings coming up" icon={CalendarPlus} action={canBook && <button type="button" onClick={book} className="btn-secondary">Book a meeting</button>}>{founder ? 'What the BD team and your managers book shows up here.' : bookable ? `Choose a free time of ${host}.` : 'Ask for free hours first.'}</Empty>
          )}
        </Card>
      )}
      {opened && !form && <MeetingView key={opened._id} meeting={opened} data={data} busy={busy} run={run} onForm={setForm} onClose={() => open(null)} />}
      {form === 'book' && canBook && <BookForm data={data} lead={lead} run={run} onSaved={open} onClose={close} />}
      {form === 'hours' && founder && <HoursForm data={data} run={run} onClose={close} />}
      {form === 'busy' && founder && <BusyForm data={data} run={run} onClose={close} />}
      {form === 'edit' && opened && <EditForm meeting={opened} data={data} run={run} onClose={close} />}
      {form === 'move' && opened && <MoveForm meeting={opened} data={data} run={run} onClose={close} />}
      {['cancel', 'no'].includes(form) && opened && <CloseForm meeting={opened} no={form === 'no'} run={run} onClose={close} />}
    </>
  );
}
