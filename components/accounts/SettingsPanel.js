'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import { accountsAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { hasFullAccess } from '../../lib/roles';
import { errorText, sentence } from '../../lib/people';
import { useConfirm } from '../Confirm';
import { FieldGrid } from '../RecordForm';
import { Card, IconButton, LoadError, PageHeader, PageLoading, Tabs } from '../ui';

const number = (name, label, extra) => ({ name, label, type: 'number', required: true, ...extra });
const switchField = (name, label, hint) => ({
  name, wide: true,
  render: (form, set) => <label className="flex items-start gap-2.5"><input type="checkbox" className="mt-1" checked={!!form[name]} onChange={(e) => set({ [name]: e.target.checked })} /><span>{label}{hint && <span className="block text-[13px] text-ink-3">{hint}</span>}</span></label>,
});

// One card with its own save button. `pack` turns the form into what is sent.
function Section({ title, description, initial, fields, children, pack = (form) => form, onSaved }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const set = (patch) => { setDirty(true); setForm((f) => ({ ...f, ...patch })); };
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await accountsAPI.saveSettings(pack(form));
      toast.success('Saved');
      setDirty(false);
      onSaved();
    } catch (err) {
      toast.error(errorText(err, 'Could not save the settings'));
    }
    setSaving(false);
  };
  return (
    <form onSubmit={save}>
      <Card title={title} description={description}>
        {fields && <FieldGrid fields={typeof fields === 'function' ? fields(form) : fields} form={form} set={set} />}
        {children?.(form, set)}
        <div className="mt-5 flex justify-end"><button disabled={saving || !dirty} className="btn-primary">{saving ? 'Saving…' : 'Save'}</button></div>
      </Card>
    </form>
  );
}

const cell = (label, value, onChange, props) => <input className="input" type="number" min="0" step="any" inputMode="decimal" required aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} {...props} />;

function Slabs({ rows, standard, onChange }) {
  const confirm = useConfirm();
  const change = (i, patch) => onChange(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const reset = async () => {
    if (await confirm({ title: 'Use the standard slabs?', body: 'These are the slabs for July 2026 to June 2027. Press Save afterwards.', action: 'Use them', danger: false })) onChange(standard);
  };
  return (
    <div className="mt-5">
      <p className="mb-2 font-medium">Tax slabs, a year in rupees</p>
      <div className="grid grid-cols-[1fr_1fr_5rem_2.25rem] items-center gap-2 text-[13px] text-ink-3"><span>Income above</span><span>Fixed tax</span><span>Then %</span><span /></div>
      {rows.map((r, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <div key={i} className="mt-2 grid grid-cols-[1fr_1fr_5rem_2.25rem] items-center gap-2">
          {cell(`Slab ${i + 1}, income above`, r.from, (v) => change(i, { from: v }))}
          {cell(`Slab ${i + 1}, fixed tax`, r.fixed, (v) => change(i, { fixed: v }))}
          {cell(`Slab ${i + 1}, percent`, r.rate, (v) => change(i, { rate: v }), { max: 100 })}
          <IconButton icon={Trash2} label={`Remove slab ${i + 1}`} disabled={rows.length === 1} onClick={() => onChange(rows.filter((_, n) => n !== i))} />
        </div>
      ))}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => onChange([...rows, { from: '', fixed: '', rate: '' }])} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add slab</button>
        <button type="button" onClick={reset} className="btn-quiet btn-sm">Standard slabs</button>
      </div>
    </div>
  );
}

const keep = (data, ...keys) => Object.fromEntries(keys.map((k) => [k, data[k] ?? '']));

export default function SettingsPanel() {
  const { user } = useAuth();
  const { data, failed, load } = useRecords(accountsAPI.settings);
  const [view, setView] = useState('company');
  if (failed) return <LoadError what="the Accounts settings" onRetry={load} />;
  if (!data) return <PageLoading />;
  const views = [['company', 'Company and invoices'], ['payroll', 'Payroll'], ['settlement', 'Final settlement'], ['bills', 'Bills and tax'], ['budget', 'Budget']];
  return (
    <>
      <PageHeader title="Accounts settings" description="The rates are a starting point, not tax or legal advice. Check them with your adviser, and again every July" />
      <Tabs className="mb-6" value={view} onChange={setView} items={views} label="Accounts settings" />
      <div className="max-w-3xl space-y-6">
        {view === 'company' && (
          <Section
            key="company"
            title="Company and invoices"
            description="Printed on every invoice and payslip"
            initial={{ ...keep(data.company || {}, 'name', 'address', 'email', 'phone', 'taxNumber', 'payTo'), ...keep(data, 'invoicePrefix', 'invoiceDays') }}
            pack={({ invoicePrefix, invoiceDays, ...company }) => ({ company, invoicePrefix, invoiceDays })}
            onSaved={load}
            fields={[
              { name: 'name', label: 'Company name', maxLength: 120 },
              { name: 'email', label: 'Email for billing', type: 'email', maxLength: 120 },
              { name: 'phone', label: 'Phone', maxLength: 60 },
              { name: 'taxNumber', label: 'Tax number (NTN)', maxLength: 60 },
              { name: 'address', label: 'Address', type: 'textarea', wide: true, maxLength: 400 },
              { name: 'payTo', label: 'How clients pay you', type: 'textarea', wide: true, maxLength: 1000, hint: 'Bank, account title, IBAN and SWIFT, or a Wise or Payoneer link' },
              { name: 'invoicePrefix', label: 'Invoice numbers start with', maxLength: 10, hint: 'INV gives INV-2027-0001' },
              number('invoiceDays', 'Days to pay an invoice', { step: 1, max: 365 }),
            ]}
          />
        )}
        {view === 'payroll' && (
          <Section
            key="payroll"
            title="Payroll"
            description="Used when you press Prepare salaries on the Payroll page"
            initial={keep(data, 'salaryTax', 'taxSlabs', 'eobi', 'eobiWage', 'eobiEmployee', 'eobiEmployer', 'dayDivisor', 'payday')}
            onSaved={load}
            fields={(form) => [
              number('dayDivisor', "A day's pay is the salary divided by", { min: 1, max: 31, step: 1 }),
              number('payday', 'Salaries are due on day', { min: 1, max: 28, step: 1, hint: 'Of the month after' }),
              switchField('eobi', 'Work out EOBI', 'Your company and the employee both pay a share of the minimum wage'),
              ...(form.eobi ? [number('eobiWage', 'Minimum wage it is based on (PKR)', { wide: true, hint: 'It differs by province and changes often, so check it' }), number('eobiEmployee', "Employee's share, %", { max: 100 }), number('eobiEmployer', "Company's share, %", { max: 100 })] : []),
              switchField('salaryTax', 'Work out income tax on salaries'),
            ]}
          >
            {(form, set) => form.salaryTax && <Slabs rows={form.taxSlabs} standard={data.standard.taxSlabs} onChange={(taxSlabs) => set({ taxSlabs })} />}
          </Section>
        )}
        {view === 'settlement' && (
          <Section
            key="settlement"
            title="Final settlement"
            description="What your contracts and the law in your province say. Every line can still be changed for each person"
            initial={keep(data, 'leaveDays', 'noticeDays', 'gratuity', 'gratuityDays', 'gratuityDivisor')}
            onSaved={load}
            fields={(form) => [
              number('leaveDays', 'Paid annual leave a year', { max: 60, hint: 'Unused days are paid out. 0 means they are not' }),
              number('noticeDays', 'Notice period in days', { max: 180, step: 1, hint: '0 means notice is never paid or taken off' }),
              switchField('gratuity', 'We pay gratuity', 'Leave it off if you have a provident fund instead'),
              ...(form.gratuity ? [number('gratuityDays', 'Days of pay for each year', { max: 90 }), number('gratuityDivisor', "For gratuity, a day's pay is the salary divided by", { min: 1, max: 31, step: 1 })] : []),
            ]}
          />
        )}
        {view === 'bills' && (
          <Section
            key="bills"
            title="Bills and tax held back"
            initial={keep(data, 'billLimit', 'withholdTax', 'withholding')}
            pack={({ billLimit, ...rest }) => (hasFullAccess(user) ? { billLimit, ...rest } : rest)}
            onSaved={load}
            fields={[
              number('billLimit', 'Bills above this need approval (PKR)', { wide: true, disabled: !hasFullAccess(user), hint: hasFullAccess(user) ? '0 means every bill' : 'Only the Operations Manager and the Super Admin can change this. 0 means every bill' }),
              switchField('withholdTax', 'We hold tax back from suppliers', 'Companies usually have to. The ERP then suggests the amount for each bill'),
            ]}
          >
            {(form, set) => form.withholdTax && (
              <div className="mt-5">
                <p className="mb-2 font-medium">Tax held back, in %</p>
                <div className="grid grid-cols-[1fr_5.5rem_5.5rem] items-end gap-2 text-[13px] text-ink-3"><span>What you buy</span><span>On the taxpayers list</span><span>Not on the list</span></div>
                {form.withholding.map((w, i) => {
                  const change = (patch) => set({ withholding: form.withholding.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
                  return w.key !== 'none' && <div key={w.key} className="mt-2 grid grid-cols-[1fr_5.5rem_5.5rem] items-center gap-2"><span>{w.label}</span>{cell(`${w.label}, on the list`, w.filer, (v) => change({ filer: v }), { max: 100 })}{cell(`${w.label}, not on the list`, w.nonFiler, (v) => change({ nonFiler: v }), { max: 100 })}</div>;
                })}
              </div>
            )}
          </Section>
        )}
        {view === 'budget' && (
          <Section
            key="budget"
            title="Monthly budget"
            description="In rupees. Leave a category empty if you do not want a limit"
            initial={Object.fromEntries(data.categories.map((c) => [c, data.budget?.[c] || '']))}
            pack={(form) => ({ budget: form })}
            onSaved={load}
            fields={data.categories.map((c) => ({ name: c, label: c === 'payroll' ? 'Salaries' : sentence(c), type: 'number' }))}
          />
        )}
      </div>
    </>
  );
}
