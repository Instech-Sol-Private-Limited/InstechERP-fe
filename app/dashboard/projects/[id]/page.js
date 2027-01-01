'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { paymentsAPI, projectsAPI } from '../../../../lib/api';
import { useAuth } from '../../../../contexts/AuthContext';
import { useMoney } from '../../../../hooks/useMoney';
import { useTab } from '../../../../hooks/useTab';
import { canManageProjects, runsAccounts } from '../../../../lib/roles';
import { errorText, localToday, plural, shortDate, toDateInput } from '../../../../lib/people';
import { CURRENCIES, PLATFORMS, PRIORITIES, PROJECT_STATUSES, STAGES, healthOptions, isOverdue, labelOf } from '../../../../lib/projects';
import { useConfirm } from '../../../../components/Confirm';
import HealthBadge from '../../../../components/HealthBadge';
import ManagerPicker from '../../../../components/ManagerPicker';
import RecordForm, { Field, FieldGrid } from '../../../../components/RecordForm';
import { accountFields, useAccounts } from '../../../../components/accounts/money';
import { BarList, Blocks, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Person, Stat, StatusBadge, Stats, Tabs } from '../../../../components/ui';

function PaymentForm({ project, onClose, onSaved }) {
  const hourly = project.type === 'hourly';
  const { user } = useAuth();
  const knows = runsAccounts(user);
  const accounts = useAccounts(knows);
  const save = async (form) => {
    await paymentsAPI.create({
      projectId: project._id,
      amount: parseFloat(form.amount),
      currency: form.currency,
      feeAmount: form.feeAmount ? parseFloat(form.feeAmount) : undefined,
      taxAmount: form.taxAmount ? parseFloat(form.taxAmount) : undefined,
      status: form.status,
      paymentMethod: form.paymentMethod,
      date: form.date,
      note: form.note,
      account: form.account,
      accountAmount: form.accountAmount,
      ...(hourly && form.hours && { hours: parseFloat(form.hours) }),
    });
    toast.success('Payment added');
    onSaved();
  };
  return (
    <RecordForm
      title="Add payment"
      description={project.name}
      submitLabel="Save payment"
      onClose={onClose}
      onSave={save}
      initial={{ date: localToday(), hours: '', amount: '', currency: project.currency || 'USD', feeAmount: '', taxAmount: '', status: 'received', paymentMethod: '', note: '', account: '', accountAmount: '' }}
      // Hours times the rate gives the amount; it can still be typed over.
      derive={(patch) => (hourly && patch.hours && project.hourlyRate ? { amount: (parseFloat(patch.hours) * project.hourlyRate).toFixed(2) } : {})}
      sections={(form) => [
        {
          fields: [
            hourly && { name: 'hours', label: 'Billable hours', type: 'number', required: true, hint: `Fills in the amount at ${project.hourlyRate} ${project.currency} an hour` },
            { name: 'amount', label: `Amount (${form.currency})`, type: 'number', required: true },
            { name: 'currency', label: 'Currency', options: CURRENCIES },
            { name: 'date', label: 'Date', type: 'date', required: true },
            { name: 'status', label: 'Status', options: [['received', 'Received'], ['pending', 'Pending']] },
            { name: 'paymentMethod', label: 'Paid through', optional: true, placeholder: 'Wise, Payoneer, bank' },
            ...(knows && form.status === 'received' ? accountFields(accounts, form, form.currency, 'Arrived on') : []),
          ],
        },
        {
          title: 'Fee and tax',
          fields: [
            { name: 'feeAmount', label: `Platform fee (${form.currency})`, type: 'number', optional: true, hint: `Leave empty to use ${project.serviceFeePercent || 0}%` },
            { name: 'taxAmount', label: `Tax (${form.currency})`, type: 'number', optional: true, hint: `Leave empty to use ${project.taxPercent || 0}%` },
            { name: 'note', label: 'Note', wide: true, optional: true, maxLength: 300, placeholder: 'Milestone, week or invoice number' },
          ],
        },
      ]}
    />
  );
}

function DeliveryControls({ project, onSave, saving }) {
  const [percent, setPercent] = useState(project.completionPercent || 0);
  useEffect(() => setPercent(project.completionPercent || 0), [project.completionPercent]);
  const commit = () => Number(percent) !== (project.completionPercent || 0) && onSave({ completionPercent: Number(percent) });
  const select = (key, label, options, fallback) => (
    <Field label={label}>
      <select className="input" disabled={saving} value={project[key] || fallback} onChange={(e) => onSave({ [key]: e.target.value })}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </Field>
  );
  return (
    <Card title="Delivery" description="Changes save as you make them">
      <div className="space-y-4">
        {project.taskCount > 0 ? <p className="text-[13px] text-ink-3">{percent}% done, worked out from {plural(project.taskCount, 'task')}</p> : <label className="block">
          <span className="mb-2 flex justify-between text-[13px] text-ink-2"><span>Progress</span><span className="font-medium text-ink">{percent}%</span></span>
          <input type="range" min="0" max="100" disabled={saving} value={percent} onChange={(e) => setPercent(e.target.value)} onPointerUp={commit} onKeyUp={commit} onBlur={commit} className="w-full" />
        </label>}
        {select('deliveryStage', 'Stage', STAGES, 'development')}
        {select('healthStatus', 'Health', healthOptions(isOverdue(project)), 'on_track')}
        {select('status', 'Status', PROJECT_STATUSES, 'active')}
      </div>
    </Card>
  );
}

const SETTINGS = ['name', 'clientName', 'deadline', 'priority', 'description', 'currency', 'hourlyRate', 'fixedAmount', 'serviceFeePercent', 'taxPercent'];
function ProjectSettings({ project, onSave, saving }) {
  const [form, setForm] = useState(() => ({ ...Object.fromEntries(SETTINGS.map((k) => [k, project[k] ?? ''])), deadline: toDateInput(project.deadline) }));
  const submit = (e) => {
    e.preventDefault();
    const numbers = Object.fromEntries(['hourlyRate', 'fixedAmount', 'serviceFeePercent', 'taxPercent'].map((k) => [k, Number(form[k] || 0)]));
    onSave({ ...form, ...numbers, deadline: form.deadline || null });
  };
  const price = project.type === 'hourly' ? { name: 'hourlyRate', label: `Hourly rate (${form.currency})` } : { name: 'fixedAmount', label: `Fixed amount (${form.currency})` };
  const groups = [
    ['About', [
      { name: 'name', label: 'Project name', required: true, maxLength: 100 },
      { name: 'clientName', label: 'Client name' },
      { name: 'deadline', label: 'Deadline', type: 'date' },
      { name: 'priority', label: 'Priority', options: PRIORITIES },
      { name: 'description', label: 'Description', type: 'textarea', wide: true, maxLength: 1000 },
    ]],
    ['Price and fees', [
      { ...price, type: 'number' },
      { name: 'currency', label: 'Currency', options: CURRENCIES },
      { name: 'serviceFeePercent', label: 'Platform fee, %', type: 'number', max: 100 },
      { name: 'taxPercent', label: 'Tax, %', type: 'number', max: 100 },
    ]],
  ];
  return (
    <form onSubmit={submit} className="max-w-3xl">
      <Card title="Project settings">
        <div className="space-y-6">
          {groups.map(([title, fields]) => (
            <fieldset key={title} className="min-w-0">
              <legend className="mb-3 font-semibold">{title}</legend>
              <FieldGrid form={form} set={(patch) => setForm((f) => ({ ...f, ...patch }))} fields={fields} />
            </fieldset>
          ))}
        </div>
        <div className="mt-5 flex justify-end"><button disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save changes'}</button></div>
      </Card>
    </form>
  );
}

function WorkLog({ logs }) {
  if (!logs.length) return <Empty title="No work logged yet">Project managers add time and task updates under Time logs. They show up here.</Empty>;
  return (
    <ul className="divide-y divide-line border-t border-line">
      {logs.map((log) => (
        <li key={log._id} className="px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-medium">{log.taskTitle}</p>
              <p className="text-[13px] text-ink-3">{log.employee?.employeeName || log.loggedBy?.name || 'Unassigned'}, {shortDate(log.date)}, {log.hours || 0} h</p>
            </div>
            <StatusBadge status={log.status} />
          </div>
          {log.taskDetails && <p className="mt-2 max-w-2xl text-ink-2">{log.taskDetails}</p>}
          {log.blockers && <p className="mt-2 rounded-lg bg-warn-tint px-3 py-2 text-warn">Blocked by: {log.blockers}</p>}
          {log.deliverableLink && <a href={log.deliverableLink} target="_blank" rel="noreferrer" className="link mt-2 inline-flex items-center gap-1.5">Open deliverable <ExternalLink size={14} strokeWidth={1.5} /></a>}
        </li>
      ))}
    </ul>
  );
}

export default function ProjectDetailPage() {
  const { user } = useAuth();
  const canManage = canManageProjects(user);
  const { id } = useParams();
  const router = useRouter();
  const confirm = useConfirm();
  const [project, setProject] = useState(null);
  const [payments, setPayments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [allLogs, setAllLogs] = useState(false);
  const tabs = [['overview', 'Overview'], ['resources', 'Team'], ['finance', 'Payments'], canManage && ['settings', 'Settings']].filter(Boolean);
  const [tab, setTab] = useTab(tabs.map(([t]) => t), 'overview');
  const money = useMoney(project?.exchangeRate);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [pr, pay, mgr] = await Promise.all([
        projectsAPI.get(id),
        paymentsAPI.forProject(id),
        projectsAPI.projectManagers().catch(() => ({ data: { data: [] } })),
      ]);
      setProject(pr.data.data);
      setPayments(pay.data.data || []);
      setManagers(mgr.data.data || []);
    } catch (err) {
      if ([400, 404].includes(err.response?.status)) {
        toast.error('That project no longer exists');
        router.replace('/dashboard/projects');
      } else setFailed(true);
    }
  }, [id, router]);
  useEffect(() => {
    load();
  }, [load]);

  const update = async (updates) => {
    setSaving(true);
    try {
      await projectsAPI.update(id, updates);
      toast.success('Saved');
      await load();
    } catch (err) {
      toast.error(errorText(err, 'Could not save the change'));
    } finally {
      setSaving(false);
    }
  };
  const removePayment = async (p) => {
    if (!(await confirm({ title: 'Delete this payment?', body: `${money.text(p.amount, p.currency)} from ${shortDate(p.date)} will be removed from the project's earnings.` }))) return;
    try {
      await paymentsAPI.delete(p._id);
      toast.success('Payment deleted');
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not delete the payment'));
    }
  };

  const hours = useMemo(() => {
    const map = {};
    (project?.timeLogs || []).forEach((l) => {
      const key = l.employee?.employeeName || l.loggedBy?.name || 'Unassigned';
      map[key] = (map[key] || 0) + (Number(l.hours) || 0);
    });
    return Object.entries(map).map(([label, value]) => ({ label, value }));
  }, [project]);

  if (failed) return <LoadError what="this project" onRetry={load} />;
  if (!project) return <PageLoading />;

  const currency = project.currency || 'USD';
  const logs = project.timeLogs || [];
  const team = project.assignments || [];
  const pmIds = (project.projectManagers || []).map((m) => m._id || m);
  const overdue = isOverdue(project);
  const cell = (p, key) => money.show(p[key] || 0, p.currency || currency);

  return (
    <>
      <PageHeader
        back={{ href: '/dashboard/projects', label: 'Projects' }}
        title={project.name}
        description={[project.clientName || 'No client', labelOf(PLATFORMS, project.platform), project.type === 'hourly' ? `${money.text(project.hourlyRate, currency)} an hour` : `${money.text(project.fixedAmount, currency)} fixed`].join(', ')}
        actions={
          <>
            <HealthBadge project={project} />
            {canManage && <Link href={`/delivery?tab=projects&open=${id}`} className="btn-secondary">Plan and tasks</Link>}
            <button type="button" onClick={() => setAdding(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add payment</button>
          </>
        }
      />
      {adding && <PaymentForm project={project} onClose={() => setAdding(false)} onSaved={load} />}
      <div className="space-y-6">
        <Stats>
          <Stat label="Net earned" value={money.show(project.netEarned || project.totalEarned, currency)} note={`${money.short(project.totalEarned, currency)} before fees`} />
          <Stat label="Progress" value={<Blocks value={project.completionPercent} />} note={labelOf(STAGES, project.deliveryStage || 'development')} />
          <Stat label="Hours worked" value={(project.operationalHours || 0).toFixed(1)} note={`${(project.totalHours || 0).toFixed(1)} billed to the client`} />
          <Stat label="Deadline" value={project.deadline ? shortDate(project.deadline) : 'Not set'} tone={overdue ? 'bad' : undefined} note={`${labelOf(PRIORITIES, project.priority || 'medium')} priority`} />
        </Stats>
        <Tabs items={tabs} value={tab} onChange={setTab} label="Project sections" />

        {tab === 'overview' && (
          <div className="grid items-start gap-6 xl:grid-cols-3">
            <div className="space-y-6 xl:col-span-2">
              {project.description && <Card title="About"><p className="max-w-2xl whitespace-pre-line text-ink-2">{project.description}</p></Card>}
              <Card title="Work log" description={logs.length ? plural(logs.length, 'update') : undefined} flush>
                <WorkLog logs={allLogs ? logs : logs.slice(0, 8)} />
                {logs.length > 8 && !allLogs && <div className="border-t border-line p-3 text-center"><button type="button" onClick={() => setAllLogs(true)} className="btn-quiet btn-sm">Show all {logs.length}</button></div>}
              </Card>
            </div>
            <div className="space-y-6">
              {canManage && <DeliveryControls project={project} onSave={update} saving={saving} />}
              <Card title="Hours by person"><BarList rows={hours} format={(v) => `${v.toFixed(1)} h`} empty="No hours logged yet" /></Card>
            </div>
          </div>
        )}

        {tab === 'resources' && (
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <Card title="Project managers" description={canManage ? 'Tick who runs this project' : undefined}>
              <ManagerPicker managers={canManage ? managers : project.projectManagers || []} value={pmIds} disabled={!canManage || saving} onChange={(projectManagers) => update({ projectManagers })} />
            </Card>
            <Card title="People on this project" flush>
              <DataTable
                label="People on this project"
                rows={team}
                columns={[
                  { label: 'Person', cell: (a) => <Person name={a.employee?.employeeName || 'Former employee'} detail={a.roleTitle} /> },
                  { label: 'Share of time', cell: (a) => `${a.allocationPercent || 0}%` },
                  { label: 'Status', cell: (a) => <StatusBadge status={a.status} /> },
                ]}
                empty={<Empty title="Nobody assigned yet">Assign people under Team and time.</Empty>}
              />
            </Card>
          </div>
        )}

        {tab === 'finance' && project.changes?.length > 0 && (
          <Card title="Changes the client agreed to" description="On top of the original price. Invoice them separately." flush>
            <ul className="divide-y divide-line border-t border-line">{project.changes.map((c) => <li key={c._id} className="flex items-baseline justify-between gap-4 px-5 py-3"><span className="min-w-0 break-words">{c.title}<span className="block text-[13px] text-ink-3">{shortDate(c.answeredAt)}, {c.hours} h</span></span><span className="shrink-0 font-medium">{c.price ? money.show(c.price, c.currency) : 'Free'}</span></li>)}</ul>
          </Card>
        )}
        {tab === 'finance' && (
          <Card title="Payments" description={payments.length ? plural(payments.length, 'payment') : undefined} flush>
            <DataTable
              label="Payments"
              rows={payments}
              columns={[
                { label: 'Date', cell: (p) => <span><span className="whitespace-nowrap font-medium">{shortDate(p.date)}</span>{(p.note || p.paymentMethod) && <span className="block text-[13px] text-ink-3">{p.note || p.paymentMethod}</span>}</span> },
                { label: 'Hours', right: true, cell: (p) => (p.hours ? `${p.hours} h` : '—') },
                { label: 'Amount', right: true, cell: (p) => cell(p, 'amount') },
                { label: 'Fee', right: true, wide: true, cell: (p) => cell(p, 'feeAmount') },
                { label: 'Tax', right: true, wide: true, cell: (p) => cell(p, 'taxAmount') },
                { label: 'You keep', right: true, cell: (p) => <span className="font-medium text-ink">{cell(p, 'netAmount')}</span> },
                { label: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
              ]}
              actions={(p) => <IconButton icon={Trash2} label="Delete payment" onClick={() => removePayment(p)} />}
              empty={<Empty title="No payments yet" action={<button type="button" onClick={() => setAdding(true)} className="btn-secondary">Add the first payment</button>}>Fees and tax are worked out for you.</Empty>}
            />
          </Card>
        )}

        {tab === 'settings' && <ProjectSettings project={project} onSave={update} saving={saving} />}
      </div>
    </>
  );
}
