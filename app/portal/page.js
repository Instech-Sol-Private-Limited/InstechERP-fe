'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { LogIn, LogOut, Plus } from 'lucide-react';
import { policiesAPI, portalAPI, requestsAPI } from '../../lib/api';
import { currentPosition } from '../../lib/location';
import { useRecords } from '../../hooks/useRecords';
import { useTab } from '../../hooks/useTab';
import { LEAVE_TYPES, errorText, formatDay, formatMinutes, formatRange, formatTime, leaveLabel, localToday, plural, shiftDays, shiftHours, thisMonth } from '../../lib/people';
import { useConfirm } from '../../components/Confirm';
import { RequestStatus, Steps } from '../../components/approvals';
import ExpenseRequests from '../../components/ExpenseRequests';
import { Review } from '../../components/performance';
import MonthPicker from '../../components/MonthPicker';
import PasswordForm from '../../components/PasswordForm';
import RecordForm from '../../components/RecordForm';
import TimesheetTable from '../../components/TimesheetTable';
import MyPolicies from '../../components/hr/MyPolicies';
import MySteps from '../../components/hr/MySteps';
import MyPayslips from '../../components/portal/MyPayslips';
import MyRequests from '../../components/portal/MyRequests';
import { CorrectionForm } from '../../components/portal/RequestForms';
import MyWork from '../../components/portal/MyWork';
import { Badge, Card, Empty, LoadError, Loading, PageHeader, PageLoading, Stat, StatusBadge, Stats } from '../../components/ui';

function TodayCard({ overview, onChange }) {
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
  const canIn = !row && !overview.usesDevice;
  const canOut = row?.checkIn && !row.checkOut && !overview.usesDevice;
  return (
    <section className="rounded-xl bg-ink p-5 text-paper md:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg text-paper">{formatDay(overview.today)}</h2>
          {overview.shift && <p className="mt-0.5 text-paper/70">{overview.shift.name} shift, {shiftHours(overview.shift)}, {shiftDays(overview.shift)}</p>}
        </div>
        {row && <StatusBadge status={row.status} />}
      </div>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <dl className="flex gap-10">
          <div><dt className="text-[13px] text-paper/70">Checked in</dt><dd className="mt-1 text-2xl font-medium">{formatTime(row?.checkIn)}</dd></div>
          <div><dt className="text-[13px] text-paper/70">Checked out</dt><dd className="mt-1 text-2xl font-medium">{formatTime(row?.checkOut)}</dd></div>
        </dl>
        {canIn && <button type="button" disabled={busy} onClick={() => act(portalAPI.checkIn, 'Checked in')} className="btn h-12 w-full bg-brand-light px-6 text-base text-ink hover:bg-paper focus-visible:ring-offset-ink sm:w-auto"><LogIn size={18} strokeWidth={1.5} /> Check in</button>}
        {canOut && <button type="button" disabled={busy} onClick={() => act(portalAPI.checkOut, 'Checked out')} className="btn h-12 w-full bg-paper px-6 text-base text-ink hover:bg-white focus-visible:ring-offset-ink sm:w-auto"><LogOut size={18} strokeWidth={1.5} /> Check out</button>}
      </div>
      {row?.status === 'late' && row.lateMinutes > 0 && <p className="mt-4 text-paper/70">You checked in {formatMinutes(row.lateMinutes)} after your shift started.</p>}
      {overview.needsLocation && (canIn || canOut) && <p className="mt-4 text-[13px] text-paper/70">You need to be at the office. Your browser asks for your location, which is checked and not saved.</p>}
      {overview.usesDevice && <p className="mt-4 text-[13px] text-paper/70">Your times come from the attendance device. Checked out shows your latest scan.</p>}
    </section>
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

function WaitingRequests() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    requestsAPI.count().then((res) => setCount(res.data.data.mine)).catch(() => {});
  }, []);
  if (!count) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warn-tint px-4 py-3 text-warn">
      <p>HR or Accounts {count === 1 ? 'needs an answer' : `needs ${count} answers`} from you.</p>
      <Link href="/portal?tab=requests" className="btn-secondary btn-sm">Answer now</Link>
    </div>
  );
}

function Overview({ overview, reload }) {
  const p = overview.profile || {};
  const details = [
    ['Designation', p.designation],
    ['Department', p.department],
    ['Manager', p.manager?.name || p.supervisor],
    ['Work location', p.workLocation],
    ['Joined', p.dateOfJoining && formatDay(p.dateOfJoining)],
    ['Email', p.email],
    ['Phone', p.contactNumber],
  ];
  return (
    <div className="space-y-6">
      <TodayCard overview={overview} onChange={reload} />
      <WaitingRequests />
      <UnreadPolicies />
      <MySteps quiet />
      <Stats columns={3}>
        <Stat label="Leave taken this year" value={plural(overview.leaveDaysThisYear || 0, 'day')} href="/portal?tab=leaves" />
        <Stat label="Leave waiting for an answer" value={overview.pendingLeaves} href="/portal?tab=leaves" />
        <Stat label="Projects you are on" value={overview.activeAssignments} href="/portal?tab=work" className="col-span-2 lg:col-span-1" />
      </Stats>
      <Performance />
      <Card title="My details" action={<Link href="/portal?tab=requests" className="btn-quiet btn-sm">Ask HR to change something</Link>}>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {details.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[13px] text-ink-3">{label}</dt><dd className="break-words font-medium">{value || '—'}</dd></div>)}
        </dl>
      </Card>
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
  const problems = s && [s.absentDays > 0 && `${plural(s.absentDays, 'day')} absent`, s.noRecordDays > 0 && `${plural(s.noRecordDays, 'working day')} with no record`, s.missingCheckOuts > 0 && `${plural(s.missingCheckOuts, 'day')} without a check-out`].filter(Boolean);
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
            <Stat label="Hours worked" value={formatMinutes(s.workedMinutes)} note={s.expectedMinutes === null ? undefined : `of ${formatMinutes(s.expectedMinutes)} so far`} />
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

function Leaves({ onChange, asking, setAsking }) {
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
                { name: 'type', label: 'Type', options: LEAVE_TYPES, wide: true },
                { name: 'startDate', label: 'First day', type: 'date', required: true },
                { name: 'endDate', label: 'Last day', type: 'date', min: form.startDate, optional: true, hint: 'Leave empty for a single day' },
                { name: 'reason', label: 'Reason', type: 'textarea', wide: true, optional: true, maxLength: 500 },
              ],
            },
          ]}
        />
      )}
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

const TITLES = { overview: 'Today', attendance: 'Timesheet', leaves: 'Leave', requests: 'Requests', payslips: 'Payslips', expenses: 'Expenses', work: 'My work', policies: 'Policies', account: 'Account' };

export default function EmployeePortalPage() {
  const [tab, setTab] = useTab(Object.keys(TITLES), 'overview');
  const [overview, setOverview] = useState(null);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const [request, setRequest] = useState(null);
  const [spending, setSpending] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setOverview((await portalAPI.overview()).data.data);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (failed && !overview) return <LoadError what="your portal" onRetry={load} />;
  if (!overview) return <PageLoading />;
  const actions = {
    overview: <Link href="/portal?tab=leaves" onClick={() => setAsking(true)} className="btn-secondary">Request leave</Link>,
    leaves: <button type="button" onClick={() => setAsking(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Request leave</button>,
    requests: (
      <>
        <button type="button" onClick={() => setRequest('day')} className="btn-secondary">Correct attendance</button>
        <button type="button" onClick={() => setRequest('salary')} className="btn-secondary">Ask about salary</button>
        <button type="button" onClick={() => setRequest('desk')} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Ask HR or Accounts</button>
      </>
    ),
    expenses: <button type="button" onClick={() => setSpending(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Request an expense</button>,
  }[tab];
  return (
    <>
      <PageHeader title={TITLES[tab]} actions={actions} />
      {tab === 'overview' && <Overview overview={overview} reload={load} />}
      {tab === 'attendance' && <Timesheet />}
      {tab === 'leaves' && <Leaves onChange={load} asking={asking} setAsking={setAsking} />}
      {tab === 'requests' && <MyRequests asking={request} setAsking={setRequest} />}
      {tab === 'payslips' && <MyPayslips onAsked={() => setTab('requests')} />}
      {tab === 'expenses' && <ExpenseRequests asking={spending} setAsking={setSpending} />}
      {tab === 'work' && <MyWork />}
      {tab === 'policies' && <MyPolicies />}
      {tab === 'account' && <div className="max-w-md"><PasswordForm /></div>}
    </>
  );
}
