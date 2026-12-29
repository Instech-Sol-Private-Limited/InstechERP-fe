'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { LogIn, LogOut, Send } from 'lucide-react';
import { authAPI, portalAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import TimesheetTable from '../../components/TimesheetTable';
import { LEAVE_TYPES, errorText, formatDay, formatMinutes, formatRange, formatTime, leaveLabel, localToday, shiftDays, shiftHours } from '../../lib/people';

const TABS = [
  ['overview', 'Overview'],
  ['attendance', 'Timesheet'],
  ['leaves', 'Leaves'],
  ['work', 'My work'],
  ['account', 'Account'],
];
const PANEL = 'bg-erp-panel border border-slate-300 card';
const INPUT = 'input-base bg-erp-panel border border-slate-300';

function Panel({ title, action, children }) {
  return (
    <section className={`${PANEL} p-5 md:p-6`}>
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <h2 className="text-lg font-bold text-slate-950">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const Empty = ({ children }) => <p className="text-sm text-slate-500 py-6 text-center">{children}</p>;

function Figure({ label, value }) {
  return (
    <div className={`${PANEL} p-5`}>
      <p className="text-2xl font-bold text-slate-950">{value}</p>
      <p className="text-sm text-slate-500">{label}</p>
    </div>
  );
}

function TodayCard({ overview, onChange }) {
  const [busy, setBusy] = useState(false);
  const row = overview.attendanceToday;
  const act = async (call, message) => {
    setBusy(true);
    try {
      await call();
      toast.success(message);
      await onChange();
    } catch (err) {
      toast.error(errorText(err, 'Could not update attendance'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title="Today" action={row && <StatusBadge status={row.status} />}>
      <p className="text-sm text-slate-500">{formatDay(overview.today)}</p>
      {overview.shift && <p className="text-sm text-slate-500">{overview.shift.name} shift: {shiftHours(overview.shift)}, {shiftDays(overview.shift)}</p>}
      {row?.status === 'late' && row.lateMinutes > 0 && <p className="text-sm text-amber-700">Checked in {row.lateMinutes} minutes after the start of your shift.</p>}
      <div className="flex flex-wrap items-end justify-between gap-4 mt-4">
        <dl className="flex gap-8 text-sm">
          <div>
            <dt className="text-slate-500">Checked in</dt>
            <dd className="text-xl font-bold text-slate-950">{formatTime(row?.checkIn)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Checked out</dt>
            <dd className="text-xl font-bold text-slate-950">{formatTime(row?.checkOut)}</dd>
          </div>
        </dl>
        {!row && !overview.usesDevice && (
          <button disabled={busy} onClick={() => act(portalAPI.checkIn, 'Checked in')} className="btn-primary flex items-center gap-2">
            <LogIn size={16} /> Check in
          </button>
        )}
        {row?.checkIn && !row.checkOut && !overview.usesDevice && (
          <button disabled={busy} onClick={() => act(portalAPI.checkOut, 'Checked out')} className="btn-primary flex items-center gap-2">
            <LogOut size={16} /> Check out
          </button>
        )}
      </div>
      {overview.usesDevice && <p className="text-xs text-slate-500 mt-4">Your times come from the attendance device. Checked out shows your latest scan.</p>}
    </Panel>
  );
}

function Overview({ overview, reload }) {
  const p = overview.profile || {};
  const details = [
    ['Designation', p.designation],
    ['Department', p.department],
    ['Supervisor', p.supervisor],
    ['Work location', p.workLocation],
    ['Joined', p.dateOfJoining && formatDay(p.dateOfJoining)],
    ['Email', p.email],
    ['Contact', p.contactNumber],
  ];
  return (
    <div className="space-y-6">
      <TodayCard overview={overview} onChange={reload} />
      <div className="grid sm:grid-cols-3 gap-4">
        <Figure label="Approved leave days this year" value={overview.leaveDaysThisYear} />
        <Figure label="Leave requests waiting" value={overview.pendingLeaves} />
        <Figure label="Active assignments" value={overview.activeAssignments} />
      </div>
      <Panel title="My details">
        <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="text-slate-500">{label}</dt>
              <dd className="font-semibold text-slate-950 break-words">{value || '—'}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-slate-500 mt-4">Contact HR if something here is wrong.</p>
      </Panel>
    </div>
  );
}

function Attendance() {
  const [month, setMonth] = useState(localToday().slice(0, 7));
  const [sheet, setSheet] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!month) return undefined;
    let current = true;
    setSheet(null);
    setFailed(false);
    portalAPI
      .timesheet({ month })
      .then((res) => current && setSheet(res.data.data))
      .catch((err) => {
        if (!current) return;
        setFailed(true);
        toast.error(errorText(err, 'Could not load your timesheet'));
      });
    return () => {
      current = false;
    };
  }, [month]);
  const s = sheet?.summary;
  return (
    <div className="space-y-6">
      {s && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Figure label={s.expectedMinutes === null ? 'Hours worked' : `Hours worked, of ${formatMinutes(s.expectedMinutes)} so far`} value={formatMinutes(s.workedMinutes)} />
          <Figure label="Days worked" value={s.workedDays} />
          <Figure label="Days late" value={s.lateDays} />
          <Figure label="Days on leave" value={s.leaveDays} />
          {s.absentDays > 0 && <Figure label="Days absent" value={s.absentDays} />}
          {s.noRecordDays > 0 && <Figure label="Working days with no record" value={s.noRecordDays} />}
          {s.missingCheckOuts > 0 && <Figure label="Days without a check-out" value={s.missingCheckOuts} />}
        </div>
      )}
      <Panel title="Timesheet" action={<input type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className={`${INPUT} w-auto`} />}>
        {sheet ? <TimesheetTable days={sheet.days} /> : <Empty>{failed ? 'Your timesheet could not be loaded.' : 'Loading…'}</Empty>}
        {(s?.noRecordDays > 0 || s?.missingCheckOuts > 0) && <p className="text-xs text-slate-500 mt-4">Ask HR to correct a day that is missing a record or a check-out.</p>}
      </Panel>
    </div>
  );
}

const emptyLeave = { type: 'annual', startDate: '', endDate: '', reason: '' };

function Leaves({ onChange }) {
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState(emptyLeave);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    try {
      setRows((await portalAPI.leaves()).data.data);
    } catch (err) {
      setRows([]);
      toast.error(errorText(err, 'Could not load leave requests'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await portalAPI.requestLeave({ ...form, endDate: form.endDate || form.startDate });
      toast.success('Leave request sent to HR');
      setForm(emptyLeave);
      load();
      onChange();
    } catch (err) {
      toast.error(errorText(err, 'Could not send request'));
    } finally {
      setSaving(false);
    }
  };
  const cancel = async (id) => {
    if (!confirm('Cancel this leave request?')) return;
    try {
      await portalAPI.cancelLeave(id);
      toast.success('Request cancelled');
      load();
      onChange();
    } catch (err) {
      toast.error(errorText(err, 'Could not cancel request'));
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6 items-start">
      <Panel title="Request leave">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="leave-type">Type</label>
            <select id="leave-type" className={INPUT} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {LEAVE_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="leave-start">First day</label>
            <input id="leave-start" type="date" required className={INPUT} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="leave-end">Last day</label>
            <input id="leave-end" type="date" min={form.startDate} className={INPUT} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            <p className="text-xs text-slate-500 mt-1">Leave empty for a single day.</p>
          </div>
          <div>
            <label className="label" htmlFor="leave-reason">Reason</label>
            <textarea id="leave-reason" maxLength={500} className={`${INPUT} min-h-[80px]`} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </div>
          <button disabled={saving} className="btn-primary w-full flex items-center justify-center gap-2"><Send size={16} /> Send to HR</button>
        </form>
      </Panel>
      <div className="lg:col-span-2">
        <Panel title="My requests">
          {!rows ? (
            <Empty>Loading…</Empty>
          ) : !rows.length ? (
            <Empty>You have not requested any leave yet.</Empty>
          ) : (
            <ul className="divide-y divide-slate-200">
              {rows.map((l) => (
                <li key={l._id} className="py-4 flex items-start justify-between gap-4">
                  <div className="text-sm min-w-0">
                    <p className="font-semibold text-slate-950">{leaveLabel(l.type)}, {l.days} {l.days === 1 ? 'day' : 'days'}</p>
                    <p className="text-slate-600">{formatRange(l.startDate, l.endDate)}</p>
                    {l.reason && <p className="text-slate-500 mt-1 break-words">{l.reason}</p>}
                    {l.reviewComment && <p className="text-slate-700 mt-1 break-words">HR: {l.reviewComment}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge status={l.status} />
                    {l.status === 'pending' && <button onClick={() => cancel(l._id)} className="btn-ghost py-1 px-3 text-xs">Cancel</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

function Work() {
  const [data, setData] = useState(null);
  useEffect(() => {
    portalAPI
      .work()
      .then((res) => setData(res.data.data))
      .catch((err) => {
        setData({ assignments: [], logs: [] });
        toast.error(errorText(err, 'Could not load your work'));
      });
  }, []);
  if (!data) return <Panel title="Assigned projects"><Empty>Loading…</Empty></Panel>;
  return (
    <div className="space-y-6">
      <Panel title="Assigned projects">
        {!data.assignments.length ? (
          <Empty>You are not assigned to a project yet.</Empty>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {data.assignments.map((a) => (
              <div key={a._id} className="border border-slate-200 rounded-2xl p-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold text-slate-950">{a.project.name}</p>
                  <StatusBadge status={a.status} />
                </div>
                <p className="text-slate-600 mt-1">{a.roleTitle}, {a.allocationPercent}% of your time</p>
                <p className="text-slate-500 mt-2">Deadline: {a.project.deadline ? formatDay(a.project.deadline) : 'none set'}</p>
                <p className="text-slate-500 capitalize">Stage: {String(a.project.deliveryStage || '').replaceAll('_', ' ')}, {a.project.completionPercent || 0}% done</p>
              </div>
            ))}
          </div>
        )}
      </Panel>
      <Panel title="Recent tasks">
        {!data.logs.length ? (
          <Empty>No tasks have been logged for you yet.</Empty>
        ) : (
          <ul className="divide-y divide-slate-200">
            {data.logs.map((l) => (
              <li key={l._id} className="py-3 flex items-start justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-950 break-words">{l.taskTitle}</p>
                  <p className="text-slate-500">{l.project?.name || 'Project'}, {formatDay(l.date)}, {l.hours} h</p>
                  {l.taskDetails && <p className="text-slate-600 mt-1 break-words">{l.taskDetails}</p>}
                </div>
                <StatusBadge status={l.status} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

const emptyPassword = { currentPassword: '', newPassword: '', repeat: '' };

function Account() {
  const [form, setForm] = useState(emptyPassword);
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.repeat) {
      toast.error('The new passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await authAPI.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      toast.success('Password changed');
      setForm(emptyPassword);
    } catch (err) {
      toast.error(errorText(err, 'Could not change password'));
    } finally {
      setSaving(false);
    }
  };
  const field = (id, label, autoComplete) => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} type="password" required minLength={id === 'currentPassword' ? undefined : 6} autoComplete={autoComplete} className={INPUT} value={form[id]} onChange={(e) => setForm({ ...form, [id]: e.target.value })} />
    </div>
  );
  return (
    <div className="max-w-md">
      <Panel title="Change password">
        <form onSubmit={submit} className="space-y-4">
          {field('currentPassword', 'Current password', 'current-password')}
          {field('newPassword', 'New password', 'new-password')}
          {field('repeat', 'Repeat new password', 'new-password')}
          <button disabled={saving} className="btn-primary w-full">Change password</button>
        </form>
      </Panel>
    </div>
  );
}

export default function EmployeePortalPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [failed, setFailed] = useState(false);
  const isEmployee = user?.role === 'employee';

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setOverview((await portalAPI.overview()).data.data);
    } catch (err) {
      setFailed(true);
      toast.error(errorText(err, 'Could not load your portal'));
    }
  }, []);
  useEffect(() => {
    if (isEmployee) load();
    else if (!authLoading && user) router.replace('/dashboard');
    else if (!authLoading) router.replace('/login');
  }, [isEmployee, authLoading, user, router, load]);

  return (
    <div className="min-h-screen bg-erp-bg">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-erp-bg">
        <div className="max-w-5xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-bold text-erp-ink">Instech ERP</p>
            <p className="text-xs text-slate-500 truncate">{user?.name}</p>
          </div>
          <button onClick={() => { logout(); router.push('/login'); }} className="btn-ghost flex items-center gap-2"><LogOut size={15} /> Logout</button>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-4 md:px-8 py-8 space-y-6">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900">My portal</h1>
        <nav className="flex flex-wrap gap-2">
          {TABS.map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined} className={`module-tab ${tab === id ? 'module-tab-active' : 'module-tab-idle'}`}>{label}</button>
          ))}
        </nav>
        {!overview ? (
          <div className={`${PANEL} p-6`}>
            {failed ? <div className="text-center"><p className="text-sm text-slate-600 mb-3">Your portal could not be loaded.</p><button onClick={load} className="btn-secondary">Try again</button></div> : <Empty>Loading…</Empty>}
          </div>
        ) : (
          <>
            {tab === 'overview' && <Overview overview={overview} reload={load} />}
            {tab === 'attendance' && <Attendance />}
            {tab === 'leaves' && <Leaves onChange={load} />}
            {tab === 'work' && <Work />}
            {tab === 'account' && <Account />}
          </>
        )}
      </main>
    </div>
  );
}
