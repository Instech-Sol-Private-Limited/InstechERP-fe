'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { teamAPI } from '../../../lib/api';
import { useAuth } from '../../../contexts/AuthContext';
import { ROLE_LABELS } from '../../../lib/nav';
import { canManageProjects } from '../../../lib/roles';
import { errorText, formatMonth, plural, thisMonth } from '../../../lib/people';
import { useConfirm } from '../../../components/Confirm';
import MonthPicker from '../../../components/MonthPicker';
import { RATINGS, Review } from '../../../components/performance';
import RecordForm from '../../../components/RecordForm';
import WaitingStrip from '../../../components/WaitingStrip';
import TimesheetTable from '../../../components/TimesheetTable';
import { Blocks, Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, PageLoading, Person, Stat, Stats } from '../../../components/ui';

const blankKpi = { name: '', target: '', unit: '', better: 'higher', source: '' };

function Member({ member, month }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setData(null);
    setFailed(false);
    teamAPI.member(member._id, { month }).then((res) => current && setData(res.data.data)).catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [member._id, month, attempt]);
  if (failed) return <LoadError what="this person" onRetry={() => setAttempt((n) => n + 1)} />;
  if (!data) return <Card flush><Loading /></Card>;
  return (
    <div className="space-y-6">
      <Card title="Reviews" description="The last twelve" flush>
        {data.history.length ? <ul className="divide-y divide-line border-t border-line">{data.history.map((r) => <Review key={r._id} review={r} showShared />)}</ul> : <Empty title="No reviews yet" />}
      </Card>
      <Card title="Timesheet" description={formatMonth(month)} flush><TimesheetTable days={data.days} /></Card>
    </div>
  );
}

export default function TeamPage() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [month, setMonth] = useState(thisMonth());
  const [manager, setManager] = useState('');
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(null);
  const [reviewing, setReviewing] = useState(null);
  const [kpi, setKpi] = useState(null);

  const wanted = useRef();
  const load = useCallback(async () => {
    const key = `${month} ${manager}`;
    wanted.current = key;
    setFailed(false);
    try {
      const { data: res } = await teamAPI.get({ month, manager: manager || undefined });
      if (wanted.current === key) setData(res.data);
    } catch {
      if (wanted.current === key) setFailed(true);
    }
  }, [month, manager]);
  useEffect(() => {
    load();
  }, [load]);

  if (failed) return <LoadError what="the team" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { members, kpis, teams, canReview } = data;
  const team = teams.find((t) => t._id === data.manager);
  const own = data.manager === user._id;
  const rated = members.filter((m) => m.review?.rating);
  const scored = members.filter((m) => m.review?.score !== null && m.review?.score !== undefined);
  const average = (rows, value) => rows.reduce((s, r) => s + value(r), 0) / rows.length;
  const total = (key) => members.reduce((s, m) => s + m.attendance[key], 0);
  const canPlace = canManageProjects(user) || user.role === 'hr';

  const openReview = (m) => {
    const saved = Object.fromEntries((m.review?.results || []).map((r) => [`kpi-${r.kpi}`, r.value]));
    // What the ERP measured is filled in, and can still be changed.
    const known = Object.fromEntries(Object.entries(m.measured || {}).filter(([, value]) => value !== null).map(([id, value]) => [`kpi-${id}`, value]));
    setReviewing({ ...known, ...saved, member: m, rating: m.review?.rating || '', comment: m.review?.comment || '', shared: !!m.review?.shared });
  };
  // A saved result stays on the form after its KPI is changed or deleted.
  const measured = (m) => [...(m.review?.results || []).map((r) => ({ ...r, _id: r.kpi })), ...kpis.filter((k) => !m.review?.results.some((r) => r.kpi === k._id))];
  const saveReview = async (form) => {
    await teamAPI.review(form.member._id, {
      month,
      rating: Number(form.rating) || null,
      comment: form.comment,
      shared: form.shared,
      results: measured(form.member).map((k) => ({ kpi: k._id, value: form[`kpi-${k._id}`] ?? '' })).filter((r) => r.value !== ''),
    });
    toast.success('Review saved');
    load();
  };
  const saveKpi = async ({ _id, name, target, unit, better, source }) => {
    const payload = { name, target: Number(target), unit, better, source };
    await (_id ? teamAPI.updateKpi(_id, payload) : teamAPI.createKpi({ ...payload, manager: data.manager }));
    toast.success(_id ? 'KPI updated' : 'KPI added');
    load();
  };
  // The ERP can measure these for people who work on projects.
  const sources = team?.role === 'project_manager' || (own && user.role === 'project_manager') ? data.sources || [] : [];
  const addUsual = async () => {
    try {
      for (const { key, name, target, unit, better } of sources) await teamAPI.createKpi({ name, target, unit, better, source: key, manager: data.manager }); // eslint-disable-line no-await-in-loop
      toast.success('KPIs added. Change the targets as you like');
    } catch (err) {
      toast.error(errorText(err, 'Could not add every KPI'));
    }
    load();
  };
  const removeKpi = async (k) => {
    if (!(await confirm({ title: `Delete ${k.name}?`, body: 'Months already reviewed keep their results.' }))) return;
    try {
      await teamAPI.deleteKpi(k._id);
      toast.success('KPI deleted');
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not delete the KPI'));
    }
  };
  const addKpi = canReview && <button type="button" onClick={() => setKpi(blankKpi)} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add KPI</button>;
  const targetText = (k) => `${k.better === 'lower' ? 'At most' : 'At least'} ${k.target}${k.unit ? ` ${k.unit}` : ''} a month`;

  return (
    <>
      <PageHeader
        title={open ? open.employeeName : own || !teams.length ? 'My team' : data.manager === 'none' ? 'People without a team' : `${team?.name || 'Manager'}'s team`}
        description={open ? open.designation || undefined : team && !own ? ROLE_LABELS[team.role] : 'Attendance, KPIs and monthly reviews'}
        actions={
          <>
            {open ? (
              <button type="button" onClick={() => setOpen(null)} className="btn-secondary"><ArrowLeft size={16} strokeWidth={1.5} /> Whole team</button>
            ) : (
              teams.length > 0 && (
                <select aria-label="Team" value={data.manager} onChange={(e) => setManager(e.target.value)} className="input w-auto max-w-full">
                  {!teams.some((t) => t._id === data.manager) && data.manager !== 'none' && <option value={data.manager}>Choose a team</option>}
                  {teams.map((t) => <option key={t._id} value={t._id}>{t.name}, {ROLE_LABELS[t.role]} ({t.members})</option>)}
                  <option value="none">No team yet ({data.withoutTeam})</option>
                </select>
              )
            )}
            <MonthPicker value={month} onChange={setMonth} max={thisMonth()} />
          </>
        }
      />
      {reviewing && (
        <RecordForm
          title={`Review ${reviewing.member.employeeName}`}
          description={formatMonth(month)}
          submitLabel="Save review"
          initial={reviewing}
          onClose={() => setReviewing(null)}
          onSave={saveReview}
          sections={[
            measured(reviewing.member).length > 0 && {
              title: 'KPI results',
              fields: measured(reviewing.member).map((k) => ({ name: `kpi-${k._id}`, label: k.name, type: 'number', optional: true, hint: `${targetText(k)}${k.source ? '. Filled in by the ERP' : ''}` })),
            },
            {
              title: 'Overall',
              fields: [
                { name: 'rating', label: 'Rating', options: [['', 'No rating'], ...RATINGS.map((label, i) => [i + 1, `${i + 1}, ${label}`])], wide: true },
                { name: 'comment', label: 'Comment', type: 'textarea', wide: true, optional: true, maxLength: 1000 },
                { name: 'shared', wide: true, render: (form, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={form.shared} onChange={(e) => set({ shared: e.target.checked })} /> Show this review to them in their portal</label> },
              ],
            },
          ].filter(Boolean)}
        />
      )}
      {kpi && (
        <RecordForm
          title={kpi._id ? 'Edit KPI' : 'Add KPI'}
          description="Measured every month for each person on the team"
          submitLabel={kpi._id ? 'Save changes' : 'Add KPI'}
          initial={kpi}
          onClose={() => setKpi(null)}
          onSave={saveKpi}
          derive={(patch) => {
            const s = patch.source && sources.find((x) => x.key === patch.source);
            return s ? { name: s.name, unit: s.unit, better: s.better, target: s.target } : {};
          }}
          sections={[
            {
              fields: [
                sources.length > 0 && { name: 'source', label: 'Who fills in the result', wide: true, options: [['', 'I do, in the monthly review'], ...sources.map((s) => [s.key, `The ERP: ${s.name.toLowerCase()}`])] },
                { name: 'name', label: 'What to measure', required: true, wide: true, maxLength: 80, placeholder: team?.role === 'bd_manager' || (own && user.role === 'bd_manager') ? 'Proposals sent' : 'Tasks finished' },
                { name: 'target', label: 'Monthly target', type: 'number', required: true },
                { name: 'unit', label: 'Unit', optional: true, maxLength: 20, placeholder: 'tasks, %, hours' },
                { name: 'better', label: 'Good means', options: [['higher', 'Reaching the target or more'], ['lower', 'Staying at the target or below']], wide: true },
              ],
            },
          ]}
        />
      )}
      {open ? (
        <Member member={open} month={month} />
      ) : (
        <div className="space-y-6">
          {user.role === 'bd_manager' && <WaitingStrip />}
          <Stats>
            <Stat label="People" value={members.length} />
            <Stat label="Average KPI score" value={scored.length ? `${Math.round(average(scored, (m) => m.review.score))}%` : '—'} note={`${scored.length} of ${members.length} measured`} />
            <Stat label="Average rating" value={rated.length ? `${average(rated, (m) => m.review.rating).toFixed(1)} of 5` : '—'} note={`${rated.length} of ${members.length} rated`} />
            <Stat label="Late days" value={total('lateDays')} note={`${plural(total('leaveDays'), 'day')} on leave, ${total('absentDays')} absent`} />
          </Stats>
          <Card title="People" description={formatMonth(data.month)} flush>
            <DataTable
              label="Team"
              rows={members}
              columns={[
                { label: 'Person', cell: (m) => <button type="button" onClick={() => setOpen(m)} className="text-left hover:underline"><Person name={m.employeeName} detail={m.designation || m.department || 'No designation'} /></button> },
                { label: 'Days worked', right: true, cell: (m) => m.attendance.workedDays },
                { label: 'Late', right: true, cell: (m) => m.attendance.lateDays },
                { label: 'Leave', right: true, cell: (m) => m.attendance.leaveDays },
                { label: 'Hours logged', right: true, cell: (m) => m.loggedHours.toFixed(1) },
                { label: 'KPI score', cell: (m) => (m.review && m.review.score !== null ? <Blocks value={m.review.score} label="KPI score" /> : <span className="text-ink-3">Not measured</span>) },
                { label: 'Rating', cell: (m) => (m.review?.rating ? `${m.review.rating}, ${RATINGS[m.review.rating - 1]}` : '—') },
              ]}
              actions={canReview && ((m) => <button type="button" onClick={() => openReview(m)} className="btn-quiet btn-sm">{m.review ? 'Edit review' : 'Review'}</button>)}
              empty={data.manager === 'none' ? <Empty title="Everyone has a team" /> : <Empty title="Nobody in this team yet" action={canPlace && <Link href="/hr?tab=employees" className="btn-secondary">Open employees</Link>}>{canPlace ? 'Edit an employee and choose their manager.' : 'HR adds people to your team.'}</Empty>}
            />
          </Card>
          {data.manager !== 'none' && (
            <Card title="KPIs" description="What this team is measured on" action={addKpi} flush>
              {kpis.length ? (
                <ul className="divide-y divide-line border-t border-line">
                  {kpis.map((k) => (
                    <li key={k._id} className="flex items-center justify-between gap-4 px-5 py-3">
                      <div className="min-w-0"><p className="break-words font-medium">{k.name}</p><p className="text-[13px] text-ink-3">{targetText(k)}{k.source && ', measured by the ERP'}</p></div>
                      {canReview && (
                        <div className="flex gap-1">
                          <IconButton icon={Pencil} label={`Edit ${k.name}`} onClick={() => setKpi({ ...blankKpi, ...k })} />
                          <IconButton icon={Trash2} label={`Delete ${k.name}`} onClick={() => removeKpi(k)} />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="No KPIs yet" action={canReview && sources.length > 0 && <button type="button" onClick={addUsual} className="btn-secondary">Add the usual five for developers</button>}>{canReview ? 'Add what matters for this team, with a monthly target.' : 'Their manager has not set any.'}</Empty>
              )}
            </Card>
          )}
        </div>
      )}
    </>
  );
}
