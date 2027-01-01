'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { settingsAPI } from '../../../lib/api';
import { STAGES } from '../../../lib/approvals';
import { errorText } from '../../../lib/people';
import { Field } from '../../../components/RecordForm';
import SecurityCard from '../../../components/SecurityCard';
import { Card, PageHeader } from '../../../components/ui';

function RateCard() {
  const [rate, setRate] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    settingsAPI.currency().then((res) => setRate(String(res.data.data?.usdToPkrRate || ''))).catch(() => toast.error('Could not load the exchange rate'));
  }, []);
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await settingsAPI.updateCurrency({ usdToPkrRate: Number(rate) });
      toast.success('Exchange rate saved');
    } catch (err) {
      toast.error(errorText(err, 'Could not save the rate'));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card title="Exchange rate" description="Used everywhere the ERP converts between dollars and rupees">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <Field label="Rupees for 1 US dollar"><input className="input w-44" type="number" required min="1" step="0.01" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></Field>
        <button disabled={saving || !rate} className="btn-primary">{saving ? 'Saving…' : 'Save rate'}</button>
      </form>
    </Card>
  );
}

function ApprovalsCard() {
  const [flow, setFlow] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    settingsAPI.approvals().then((res) => setFlow(res.data.data)).catch(() => toast.error('Could not load the approval steps'));
  }, []);
  const toggle = (kind, stage) => setFlow({ ...flow, [kind]: flow[kind].includes(stage) ? flow[kind].filter((s) => s !== stage) : [...flow[kind], stage] });
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      setFlow((await settingsAPI.updateApprovals(flow)).data.data);
      toast.success('Approval steps saved');
    } catch (err) {
      toast.error(errorText(err, 'Could not save the approval steps'));
    } finally {
      setSaving(false);
    }
  };
  if (!flow) return null;
  return (
    <Card title="Approval steps" description="Who approves a request, one after the other. Requests already sent keep their steps">
      <form onSubmit={save} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          {[['leave', 'Leave'], ['expense', 'Expense requests'], ['attendance', 'Attendance corrections'], ['payroll', 'Salary questions']].map(([kind, title]) => (
            <fieldset key={kind}>
              <legend className="mb-2 text-[13px] text-ink-2">{title}</legend>
              <div className="space-y-2.5">
                {STAGES.filter(([stage]) => kind !== 'payroll' || stage !== 'manager').map(([stage, label]) => <label key={stage} className="flex items-center gap-2.5"><input type="checkbox" checked={flow[kind].includes(stage)} onChange={() => toggle(kind, stage)} /> {label}</label>)}
              </div>
              {kind === 'payroll' && <p className="mt-2.5 text-[13px] text-ink-3">Managers never see salaries.</p>}
            </fieldset>
          ))}
        </div>
        <button disabled={saving || Object.values(flow).some((steps) => Array.isArray(steps) && !steps.length)} className="btn-primary">{saving ? 'Saving…' : 'Save steps'}</button>
      </form>
    </Card>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ApprovalsCard />
        <div className="space-y-6">
          <SecurityCard />
          <RateCard />
        </div>
      </div>
    </>
  );
}
