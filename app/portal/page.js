'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { LogIn, LogOut, Plus } from 'lucide-react';
import { policiesAPI, portalAPI } from '../../lib/api';
import { currentPosition } from '../../lib/location';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam, useTab } from '../../hooks/useTab';
import { LEAVE_TYPES, errorText, formatDay, formatMinutes, formatRange, formatTime, leaveLabel, localToday, plural, shiftDays, shiftHours, thisMonth } from '../../lib/people';
import { useConfirm } from '../../components/Confirm';
import { RequestStatus, Steps } from '../../components/approvals';
import ExpenseRequests from '../../components/ExpenseRequests';
import { Review } from '../../components/performance';
import MonthPicker from '../../components/MonthPicker';
import MyAccount from '../../components/account/MyAccount';
import RecordForm from '../../components/RecordForm';
import TimesheetTable from '../../components/TimesheetTable';
import MyPolicies from '../../components/hr/MyPolicies';
import MySteps from '../../components/hr/MySteps';
import MyPayslips from '../../components/portal/MyPayslips';
import MyDocuments from '../../components/portal/MyDocuments';
import MyRequests from '../../components/portal/MyRequests';
import { CorrectionForm } from '../../components/portal/RequestForms';
import BdToday from '../../components/portal/BdToday';
import MyWork from '../../components/portal/MyWork';
import NextTasks from '../../components/portal/NextTasks';
import MySurveys from '../../components/surveys/MySurveys';
import MyTraining from '../../components/training/MyTraining';
import WaitingStrip from '../../components/WaitingStrip';
import { Badge, Card, Empty, LoadError, Loading, PageHeader, PageLoading, Stat, StatusBadge, Stats } from '../../components/ui';

function TodayCard({ overview, onChange }) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const row = overview.attendanceToday;
  const act = async (call, message) => {
    setBusy(true);
    try {
      await call(overview.needsLocation ? await currentPosition() : undefined);
      toast.success(message);
      await onChange();
    } catch (err) {
      toast.error(errorText(err, err.response ? 'Could not update attendance' : err.message));
    } finally {
      setBusy(false);
    }
  };
  const checkOut = async () => {
    const worked = Math.max(Math.floor((Date.now() - new Date(row.checkIn)) / 60000), 0);
    if (await confirm({ title: 'Check out now?', body: `You worked ${formatMinutes(worked).replace(/(\d)([hm])/g, '$1 $2')} today.`, action: 'Check out', danger: false })) act(portalAPI.checkOut, 'Checked out');
  };
  const canIn = !row && !overview.usesDevice;
  const canOut = row?.checkIn && !row.checkOut && !overview.usesDevice;
  return (
    <Card title="Attendance today" description={overview.shift && `${overview.shift.name}${/shift|flexible/i.test(overview.shift.name) ? '' : ' shift'}, ${shiftHours(overview.shift)}, ${shiftDays(overview.shift)}`} action={row && <StatusBadge status={row.status} />}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-5">
        <dl className="flex gap-10">
          <div><dt className="text-[13px] text-ink-3">Checked in</dt><dd className="mt-0.5 text-[24px] font-semibold leading-8 tracking-[-.02em]">{formatTime(row?.checkIn)}</dd></div>
          <div><dt className="text-[13px] text-ink-3">Checked out</dt><dd className="mt-0.5 text-[24px] font-semibold leading-8 tracking-[-.02em]">{formatTime(row?.checkOut)}</dd></div>
        </dl>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:items-center">
          {canIn && <button type="button" disabled={busy} onClick={() => act(portalAPI.checkIn, 'Checked in')} className="btn-primary order-1 h-12 w-full px-6 text-base sm:order-2 sm:h-12 sm:w-auto"><LogIn size={18} strokeWidth={1.5} /> Check in</button>}
          {canOut && <button type="button" disabled={busy} onClick={checkOut} className="btn-secondary order-1 max-sm:flex-1 sm:order-2"><LogOut size={16} strokeWidth={1.5} /> Check out</button>}
        </div>
      </div>
      {overview.holiday && <p className="mt-4 text-ink-2">{overview.holiday.startDate <= overview.today ? 'Holiday today' : 'Next holiday'}: {overview.holiday.name}, {formatRange(overview.holiday.startDate, overview.holiday.endDate)}{overview.holiday.confirmed === false && ' (the date may still change)'}</p>}
      {row?.status === 'late' && row.lateMinutes > 0 && <p className="mt-4 text-ink-3">You checked in {formatMinutes(row.lateMinutes)} after your shift started.</p>}
      {overview.needsLocation && (canIn || canOut) && <p className="mt-4 text-[13px] text-ink-3">You need to be at the office. Your browser asks for your location, which is checked and not saved.</p>}
      {overview.usesDevice && <p className="mt-4 text-[13px] text-ink-3">Your times come from the attendance device. Checked out shows your latest scan.</p>}
    </Card>
  );
}

// Only shows up once a manager has shared a review.
function Performance() {
  const [reviews, setReviews] = useState([]);
  useEffect(() => {
    portalAPI.performance().then((res) => setReviews(res.data.data)).catch(() => {});
  }, []);
  if (!reviews.length) return null;
  return <Card title="My performance" description="Reviews from your manager" flush><ul className="divide-y divide-line border-t border-line">{reviews.map((r) => <Review key={r._id} review={r} />)}</ul></Card>;
}

function UnreadPolicies() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    policiesAPI.mine().then((res) => setCount(res.data.data.filter((p) => p.mustConfirm && !p.confirmedAt).length)).catch(() => {});
  }, []);
  if (!count) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warn-tint px-4 py-3 text-warn">
      <p>{plural(count, 'policy', 'policies')} to read and confirm.</p>
      <Link href="/portal?tab=policies" className="btn-secondary btn-sm">Read now</Link>
    </div>
  );
}

// A zero says nothing here, so only what counts is shown.
function Figures({ overview: o }) {
  const figures = [
    ['Leave taken this year', o.leaveDaysThisYear, 'leaves', plural(o.leaveDaysThisYear || 0, 'day')],
    ['Leave waiting for an answer', o.pendingLeaves, 'leaves'],
    ['Projects you are on', o.activeAssignments, 'work'],
  ].filter(([, value]) => value > 0);
  if (!figures.length) return null;
  return (
    <Stats columns={Math.max(figures.length, 2)}>
      {figures.map(([label, value, tab, text = value], i) => <Stat key={label} label={label} value={text} href={`/portal?tab=${tab}`} className={figures.length === 1 ? 'col-span-2' : figures.length === 3 && i === 2 ? 'col-span-2 lg:col-span-1' : ''} />)}
    </Stats>
  );
}

function Overview({ overview, reload }) {
  const { user } = useAuth();
  const sells = user?.role === 'bd';
  return (
    <div className="space-y-6">
      <TodayCard overview={overview} onChange={reload} />
      {sells && <BdToday />}
      <WaitingStrip except={sells ? '/bd?tab=today' : undefined} />
      <UnreadPolicies />
      <MySteps quiet />
      <NextTasks />
      <Figures overview={overview} />
      <Performance />
    </div>
  );
}

function Timesheet() {
  const [month, setMonth] = useState(thisMonth());
  const [sheet, setSheet] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { data: mine, load: loadMine } = useRecords(portalAPI.requests);
  const [fixing, setFixing] = useState(null);
  useEffect(() => {
    let current = true;
    setSheet(null);
    setFailed(false);
    portalAPI
      .timesheet({ month })
      .then((res) => current && setSheet(res.data.data))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [month, attempt]);
  const s = sheet?.summary;
  const waiting = new Set((mine?.items || []).filter((r) => r.kind === 'attendance' && r.status === 'pending').map((r) => r.date));
  const earliest = mine && new Date(Date.now() - mine.rules.correctionDays * 86400000).toLocaleDateString('en-CA');
  const correct = (d) => (waiting.has(d.date) ? <Badge tone="warn" dot>Correction sent</Badge> : mine && d.date >= earliest && d.date < localToday() && <button type="button" onClick={() => setFixing(d)} className="btn-quiet btn-sm">Correct</button>);
  const problems = s && [s.absentDays > 0 && `${plural(s.absentDays, 'day')} absent`, s.noRecordDays > 0 && `${plural(s.noRecordDays, 'working day')} with no record`, s.missingCheckIns > 0 && `${plural(s.missingCheckIns, 'day')} without a check-in`, s.missingCheckOuts > 0 && `${plural(s.missingCheckOuts, 'day')} without a check-out`].filter(Boolean);
  return (
    <div className="space-y-6">
      {fixing && <CorrectionForm day={fixing} rules={mine?.rules} onClose={() => setFixing(null)} onDone={loadMine} />}
      <MonthPicker value={month} onChange={setMonth} max={thisMonth()} />
      {failed ? (
        <LoadError what="your timesheet" onRetry={() => setAttempt((n) => n + 1)} />
      ) : !sheet ? (
        <Card flush><Loading /></Card>
      ) : (
        <>
          <Stats>
            <Stat label="Hours worked" value={formatMinutes(s.workedMinutes)} note={[s.expectedMinutes !== null && `of ${formatMinutes(s.expectedMinutes)} so far`, s.overtimeMinutes > 0 && `${formatMinutes(s.overtimeMinutes)} overtime`].filter(Boolean).join(', ') || undefined} />
            <Stat label="Days worked" value={s.workedDays} />
            <Stat label="Days late" value={s.lateDays} />
            <Stat label="Days on leave" value={s.leaveDays} />
          </Stats>
          {!!problems.length && <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">{problems.join(', ')}. Correct a day if something is wrong.</p>}
          <Card flush><TimesheetTable days={sheet.days} actions={correct} /></Card>
        </>
      )}
    </div>
  );
}

function Leaves({ onChange, asking, setAsking, taken = {}, balance = {} }) {
  const confirm = useConfirm();
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setRows((await portalAPI.leaves()).data.data);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const send = async (form) => {
    await portalAPI.requestLeave({ ...form, endDate: form.endDate || form.startDate });
    toast.success('Leave request sent for approval');
    load();
    onChange();
  };
  const used = LEAVE_TYPES.filter(([type]) => taken[type] > 0).map(([type, label]) => `${label} ${plural(taken[type], 'day')}`).join(', ');
  const cancel = async (l) => {
    if (!(await confirm({ title: 'Cancel this leave request?', body: formatRange(l.startDate, l.endDate), action: 'Cancel request' }))) return;
    try {
      await portalAPI.cancelLeave(l._id);
      toast.success('Request cancelled');
      load();
      onChange();
    } catch (err) {
      toast.error(errorText(err, 'Could not cancel the request'));
    }
  };
  const left = Object.entries(balance);
  // Said while they choose, so nobody asks for more than they have without knowing it.
  const hint = (type) => {
    const b = balance[type];
    if (!b) return used ? `Taken this year: ${used}` : 'You took no leave this year yet';
    return `${b.left > 0 ? `${b.left} of ${plural(b.allowed, 'day')} left this year` : `Nothing left of ${plural(b.allowed, 'day')} this year`}${b.waiting ? `, ${b.waiting} asked for already` : ''}`;
  };
  return (
    <>
      {asking && (
        <RecordForm
          title="Request leave"
          description="You can follow each approval step here"
          submitLabel="Send for approval"
          initial={{ type: 'annual', startDate: '', endDate: '', reason: '' }}
          onClose={() => setAsking(false)}
          onSave={send}
          sections={(form) => [
            {
              fields: [
                { name: 'type', label: 'Type', options: LEAVE_TYPES, wide: true, hint: hint(form.type) },
                { name: 'startDate', label: 'First day', type: 'date', required: true },
                { name: 'endDate', label: 'Last day', type: 'date', min: form.startDate, optional: true, hint: 'Leave empty for a single day' },
                { name: 'reason', label: 'Reason', type: 'textarea', wide: true, optional: true, maxLength: 500 },
              ],
            },
          ]}
        />
      )}
      {left.length > 0 && (
        <Stats columns={Math.max(left.length, 2)}>
          {left.map(([type, b], i) => <Stat key={type} label={`${leaveLabel(type)} leave left`} value={plural(Math.max(b.left, 0), 'day')} note={`${b.taken} of ${b.allowed} taken this year${b.waiting ? `, ${b.waiting} asked for` : ''}`} className={left.length === 1 ? 'col-span-2' : left.length === 3 && i === 2 ? 'col-span-2 lg:col-span-1' : ''} />)}
        </Stats>
      )}
      {left.length > 0 && <div className="h-6" />}
      {failed ? (
        <LoadError what="your leave" onRetry={load} />
      ) : (
        <Card flush>
          {!rows ? (
            <Loading />
          ) : !rows.length ? (
            <Empty title="No leave requested yet" action={<button type="button" onClick={() => setAsking(true)} className="btn-secondary">Request leave</button>} />
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((l) => (
                <li key={l._id} className="flex items-start justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <p className="font-medium">{leaveLabel(l.type)}, {plural(l.days, 'day')}</p>
                    <p className="text-ink-2">{formatRange(l.startDate, l.endDate)}</p>
                    {l.reason && <p className="mt-1 break-words text-ink-3">{l.reason}</p>}
                    <Steps request={l} />
                    {!l.steps?.length && l.reviewComment && <p className="mt-1 break-words">HR: {l.reviewComment}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <RequestStatus request={l} />
                    {l.status === 'pending' && <button type="button" onClick={() => cancel(l)} className="btn-quiet btn-sm">Cancel</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}

const TITLES = { overview: 'Today', attendance: 'Timesheet', leaves: 'Leave', requests: 'Requests', documents: 'My documents', payslips: 'Payslips', expenses: 'Expenses', work: 'My work', policies: 'Policies', training: 'My training', surveys: 'Surveys', account: 'Account' };

export default function EmployeePortalPage() {
  const [tab, setTab] = useTab(Object.keys(TITLES), 'overview');
  const [overview, setOverview] = useState(null);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const [request, setRequest] = useState(null);
  const [handing, setHanding] = useState(false);
  const [spending, setSpending] = useState(false);
  const [learning, setLearning] = useState(false);
  // My work opens its own form.
  useAddParam(() => ({ leaves: () => setAsking(true), expenses: () => setSpending(true), training: () => setLearning(true), requests: () => setRequest('desk') })[tab]?.(), !!overview && tab !== 'work');
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setOverview((await portalAPI.overview()).data.data);
    } catch {
      setFailed(true);
    }
  }, []);
  // The account loads its own details, also for a login without an employee record.
  const needed = tab !== 'account';
  useEffect(() => {
    if (needed) load();
  }, [needed, load]);

  if (tab === 'account') return <><PageHeader title={TITLES.account} /><MyAccount /></>;
  if (failed && !overview) return <LoadError what="your portal" onRetry={load} />;
  if (!overview) return <PageLoading />;
  const actions = {
    leaves: <button type="button" onClick={() => setAsking(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Request leave</button>,
    requests: (
      <>
        <button type="button" onClick={() => setRequest('day')} className="btn-secondary">Correct attendance</button>
        <button type="button" onClick={() => setRequest('salary')} className="btn-secondary">Ask about salary</button>
        <button type="button" onClick={() => setRequest('desk')} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Ask HR, Accounts or Operations</button>
      </>
    ),
    documents: <button type="button" onClick={() => setHanding(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Upload a document</button>,
    expenses: <button type="button" onClick={() => setSpending(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Request an expense</button>,
    training: <button type="button" onClick={() => setLearning(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Ask for training</button>,
  }[tab];
  return (
    <>
      <PageHeader title={TITLES[tab]} actions={actions} />
      {tab === 'overview' && <Overview overview={overview} reload={load} />}
      {tab === 'attendance' && <Timesheet />}
      {tab === 'leaves' && <Leaves onChange={load} asking={asking} setAsking={setAsking} taken={overview.leaveDaysByType} balance={overview.leaveBalance} />}
      {tab === 'requests' && <MyRequests asking={request} setAsking={setRequest} />}
      {tab === 'documents' && <MyDocuments adding={handing} setAdding={setHanding} />}
      {tab === 'payslips' && <MyPayslips onAsked={() => setTab('requests')} />}
      {tab === 'expenses' && <ExpenseRequests asking={spending} setAsking={setSpending} />}
      {tab === 'work' && <MyWork />}
      {tab === 'policies' && <MyPolicies />}
      {tab === 'training' && <MyTraining asking={learning} setAsking={setLearning} />}
      {tab === 'surveys' && <MySurveys />}
    </>
  );
}
