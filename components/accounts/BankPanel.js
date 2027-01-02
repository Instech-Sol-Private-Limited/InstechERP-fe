'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeftRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { cashAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { ACCOUNT_KINDS, KIND_SHORT, RECORD_KINDS, lastDayOf, readable } from '../../lib/accounts';
import { usePageExport } from '../../hooks/usePageExport';
import { formatMoney } from '../../lib/currency';
import { errorText, formatMonth, localToday, plural, shortDate, thisMonth } from '../../lib/people';
import { useConfirm } from '../Confirm';
import MonthPicker from '../MonthPicker';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, PageLoading, Stat, Stats } from '../ui';
import StatementCheck from './StatementCheck';
import { AccountTabs } from './AccountTabs';
import { accountFields } from './money';

const base = '/accounts?tab=bank';
// These change on the page they belong to.
const ELSEWHERE = { loan: '/accounts?tab=loans&view=company', owner: '/accounts?tab=balance&view=owner' };

function AccountForm({ account, onClose, onSave }) {
  return (
    <RecordForm
      title={account._id ? `Edit ${account.name}` : 'Add account'}
      submitLabel={account._id ? 'Save changes' : 'Add account'}
      initial={{ name: '', kind: 'bank', currency: 'PKR', openingBalance: '', openingDate: `${thisMonth()}-01`, archived: false, ...account }}
      onClose={onClose}
      onSave={(form) => onSave({ ...form, openingBalance: Number(form.openingBalance || 0) })}
      sections={[{ fields: [
        { name: 'name', label: 'Name', required: true, maxLength: 80, placeholder: 'Meezan current account' },
        { name: 'kind', label: 'Kind', options: ACCOUNT_KINDS },
        { name: 'currency', label: 'Currency', options: [['PKR', 'PKR'], ['USD', 'USD']] },
        { name: 'openingDate', label: 'Use it from', type: 'date', required: true, hint: 'Money before this day is not counted' },
        { name: 'openingBalance', label: 'Balance at the start of that day', type: 'number', min: undefined, required: true, wide: true },
        account._id && { name: 'archived', wide: true, render: (form, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={form.archived} onChange={(e) => set({ archived: e.target.checked })} /> No longer in use, hide it</label> },
      ].filter(Boolean) }]}
    />
  );
}

// `start`: what is known already, for example from a bank statement.
export function TransferForm({ accounts, start, onClose, onSave }) {
  const options = [['', start ? 'Choose an account' : 'None, this is a correction'], ...accounts.map((a) => [a._id, `${a.name} (${a.currency})`])];
  const find = (id) => accounts.find((a) => a._id === id);
  return (
    <RecordForm
      title="Move money"
      description={start ? 'Between two of your own accounts' : 'Between two accounts, or a correction on one of them, such as a bank charge'}
      submitLabel="Save"
      initial={{ from: accounts[0]?._id || '', to: accounts[1]?._id || '', amountOut: '', amountIn: '', date: localToday(), note: '', ...start }}
      derive={(patch, form) => (start?.amountIn && patch.from ? { amountOut: find(patch.from).currency === find(form.to)?.currency ? start.amountIn : '' } : {})}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => {
        const [from, to] = [find(form.from), find(form.to)];
        return [{ fields: [
          { name: 'from', label: 'From', options, required: !!start },
          { name: 'to', label: 'To', options, required: !!start },
          from && { name: 'amountOut', label: `Amount out (${from.currency})`, type: 'number', required: true },
          to && (!from || from.currency !== to.currency) && { name: 'amountIn', label: `Amount in (${to.currency})`, type: 'number', required: true },
          { name: 'date', label: 'Date', type: 'date', required: true, max: localToday() },
          { name: 'note', label: 'Note', wide: true, optional: !!(from && to), required: !(from && to), maxLength: 300 },
        ].filter(Boolean) }];
      }}
    />
  );
}

// Money that moved while nobody said through which account.
function Unlinked({ rows, accounts, busy, run }) {
  const [chosen, setChosen] = useState([]);
  const [linking, setLinking] = useState(null);
  const keyOf = (r) => `${r.kind} ${r.id}`;
  const picked = rows.filter((r) => chosen.includes(keyOf(r)));
  const currencies = [...new Set((linking || []).map((r) => r.currency))];
  const single = linking?.length === 1;
  // Several at once can only go to an account in their own currency.
  const fitting = single ? accounts : accounts.filter((a) => currencies.length === 1 && a.currency === currencies[0]);
  const toggle = (r) => setChosen((c) => (c.includes(keyOf(r)) ? c.filter((k) => k !== keyOf(r)) : [...c, keyOf(r)]));
  return (
    <Card
      title="Not linked to an account"
      description="Say which account this money went through, so that the balances are right"
      action={rows.length > 0 && (
        <>
          <button type="button" onClick={() => setChosen(chosen.length === rows.length ? [] : rows.map(keyOf))} className="btn-quiet btn-sm">{chosen.length === rows.length ? 'Choose none' : 'Choose all'}</button>
          <button type="button" disabled={busy || !picked.length} onClick={() => setLinking(picked)} className="btn-primary btn-sm">Link {picked.length || ''}</button>
        </>
      )}
      flush
    >
      {linking && (
        <RecordForm
          title={single ? linking[0].title : `Link ${plural(linking.length, 'record')}`}
          description={single ? formatMoney(linking[0].amount, linking[0].currency) : fitting.length ? undefined : 'These are in different currencies, or no account has their currency. Link them one by one.'}
          submitLabel="Link"
          initial={{ account: '', accountAmount: '' }}
          onClose={() => setLinking(null)}
          onSave={async (form) => {
            if (!form.account) { toast.error('Choose an account'); return false; }
            await cashAPI.link({ records: linking.map(({ kind, id }) => ({ kind, id })), account: form.account, accountAmount: form.accountAmount });
            toast.success('Linked');
            setChosen([]);
            run(async () => {});
            return true;
          }}
          sections={(form) => [{ fields: accountFields(fitting, form, linking[0].currency, 'Account') }]}
        />
      )}
      <DataTable
        label="Not linked to an account"
        rowKey={keyOf}
        rows={rows}
        columns={[
          { label: 'What', cell: (r) => <label className="flex min-w-0 items-start gap-3"><input type="checkbox" className="mt-1 shrink-0" checked={chosen.includes(keyOf(r))} onChange={() => toggle(r)} /><span className="min-w-0"><span className="block break-words font-medium">{r.title}</span><span className="block break-words text-[13px] text-ink-3">{[RECORD_KINDS[r.kind], readable(r.detail)].filter(Boolean).join(', ')}</span></span></label> },
          { label: 'Date', cell: (r) => <span className="whitespace-nowrap">{shortDate(r.day)}</span> },
          { label: 'Amount', right: true, cell: (r) => <span className={`whitespace-nowrap font-medium ${r.amount > 0 ? 'text-brand' : 'text-ink'}`}>{r.amount > 0 ? '+' : ''}{formatMoney(r.amount, r.currency)}</span> },
        ]}
        empty={<Empty title="Everything is linked" />}
      />
    </Card>
  );
}

function AccountView({ id, onChanged }) {
  const router = useRouter();
  const confirm = useConfirm();
  const exportPage = usePageExport();
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [checking, setChecking] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData((await cashAPI.month(id, month)).data.data);
    } catch {
      setFailed(true);
    }
  }, [id, month]);
  useEffect(() => {
    load();
  }, [load]);
  if (failed) return <LoadError what="this account" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { account: a, rows, start, end, bank } = data;
  // An uploaded statement says it by itself, so nobody has to type it in.
  const uploaded = bank && bank.balance !== null;
  const check = uploaded ? { balance: bank.balance, note: '' } : data.check;
  const show = (n) => formatMoney(n, a.currency);
  const off = check ? Math.round((check.balance - end) * 100) / 100 : 0;
  const matches = check && Math.abs(off) < 1;
  const change = async (call, message) => {
    try {
      await call();
      toast.success(message);
      load();
      onChanged();
    } catch (err) {
      toast.error(errorText(err, 'Could not save. Please try again.'));
    }
  };
  const removeTransfer = async (r) => {
    if (await confirm({ title: 'Delete this transfer?', body: `${r.title}, ${show(r.amount)}. It is taken off the other account too.` })) change(() => cashAPI.deleteTransfer(r.id), 'Transfer deleted');
  };
  const unlink = async (r) => {
    if (await confirm({ title: 'Take this off the account?', body: `${r.title} stays in your records, but no longer counts for ${a.name}.`, action: 'Take off' })) change(() => cashAPI.link({ records: [{ kind: r.kind, id: r.id }], account: null }), 'Taken off the account');
  };
  return (
    <>
      {checking && (
        <RecordForm
          title="Compare with the statement"
          description={`${a.name}, ${shortDate(lastDayOf(month))}`}
          submitLabel="Save"
          initial={{ balance: check?.balance ?? '', note: check?.note || '' }}
          onClose={() => setChecking(false)}
          onSave={async (form) => { await cashAPI.check(id, month, form); toast.success('Saved'); load(); onChanged(); }}
          summary={(form) => form.balance !== '' && <div className="flex items-baseline justify-between"><span className="text-ink-2">Difference with the ERP</span><span className="text-lg font-medium">{show(Number(form.balance) - end)}</span></div>}
          sections={[{ fields: [
            { name: 'balance', label: `Balance on the statement (${a.currency})`, type: 'number', min: undefined, required: true, wide: true, hint: `The ERP has ${show(end)}` },
            { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 300 },
          ] }]}
        />
      )}
      <PageHeader
        title={a.name}
        back={{ href: base, label: 'Bank and cash' }}
        description={`${KIND_SHORT[a.kind]}, ${a.currency}`}
        actions={
          <>
            <MonthPicker value={month} max={thisMonth()} onChange={setMonth} />
            {!!rows.length && <button type="button" onClick={() => exportPage(`${a.name}, ${formatMonth(month)}`, `${a.name} ${month}.csv`, [['Date', 'What', 'Detail', 'Kind', a.currency], ...rows.map((r) => [r.day, r.title, r.detail, RECORD_KINDS[r.kind], r.amount])])} className="btn-secondary">Export CSV</button>}
            {!uploaded && <button type="button" onClick={() => setChecking(true)} className="btn-secondary">{a.kind === 'cash' ? 'Enter what was counted' : 'Enter the balance'}</button>}
          </>
        }
      />
      <div className="space-y-6">
        <AccountTabs account={a} view="movements" />
        <Stats columns={3}>
          <Stat label="Start of the month" value={show(start)} />
          <Stat label={month === thisMonth() ? 'Now' : 'End of the month'} value={show(end)} tone={end < 0 ? 'bad' : undefined} />
          <Stat label="Bank statement" className="col-span-2 lg:col-span-1" value={check ? <Badge tone={matches ? 'good' : 'bad'} dot>{matches ? 'Matches' : `${show(off)} different`}</Badge> : 'Not compared'} note={check?.note || (check && `Statement says ${show(check.balance)}`) || undefined} />
        </Stats>
        <Card flush>
          <DataTable
            label={`${a.name}, ${formatMonth(month)}`}
            rowKey={(r) => `${r.kind} ${r.id} ${r.amount}`}
            rows={rows}
            columns={[
              { label: 'What', cell: (r) => <span className="min-w-0"><span className="block break-words font-medium">{r.title}</span><span className="block break-words text-[13px] text-ink-3">{[RECORD_KINDS[r.kind], readable(r.detail)].filter(Boolean).join(', ')}</span></span> },
              { label: 'Date', cell: (r) => <span className="whitespace-nowrap">{shortDate(r.day)}</span> },
              { label: 'Amount', right: true, cell: (r) => <span className={`whitespace-nowrap font-medium ${r.amount > 0 ? 'text-brand' : 'text-ink'}`}>{r.amount > 0 ? '+' : ''}{show(r.amount)}{r.estimated && <span className="block text-[13px] font-normal text-ink-3">at the rate in Settings</span>}</span> },
            ]}
            actions={(r) => (ELSEWHERE[r.kind] ? <button type="button" onClick={() => router.push(ELSEWHERE[r.kind])} className="btn-quiet btn-sm">Open</button> : r.kind === 'transfer' ? <IconButton icon={Trash2} label="Delete transfer" onClick={() => removeTransfer(r)} /> : <button type="button" onClick={() => unlink(r)} className="btn-quiet btn-sm">Take off</button>)}
            empty={<Empty title={`Nothing in ${formatMonth(month)}`} />}
          />
        </Card>
      </div>
    </>
  );
}

export default function BankPanel() {
  const router = useRouter();
  const params = useSearchParams();
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(cashAPI.list);
  const [editing, setEditing] = useState(null);
  const [moving, setMoving] = useState(false);
  const [hidden, setHidden] = useState(false);
  const open = params.get('open');
  if (open && params.get('view') === 'statement') return <StatementCheck key={open} id={open} onChanged={load} />;
  if (open) return <AccountView key={open} id={open} onChanged={load} />;
  if (failed) return <LoadError what="your accounts" onRetry={load} />;
  if (!data) return <PageLoading />;
  const active = data.accounts.filter((a) => !a.archived);
  const shown = hidden ? data.accounts : active;
  const last = new Date(Date.UTC(Number(thisMonth().slice(0, 4)), Number(thisMonth().slice(5)) - 2, 1)).toISOString().slice(0, 7);
  const save = async (form) => {
    await (editing._id ? cashAPI.update(editing._id, form) : cashAPI.create(form));
    toast.success(editing._id ? 'Account updated' : 'Account added');
    load();
  };
  const remove = async (a) => {
    if (await confirm({ title: `Delete ${a.name}?`, body: 'Only possible while nothing went through it.' })) run(() => cashAPI.delete(a._id), 'Account deleted');
  };
  const add = <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add account</button>;
  return (
    <>
      {editing && <AccountForm account={editing} onClose={() => setEditing(null)} onSave={save} />}
      {moving && <TransferForm accounts={active} onClose={() => setMoving(false)} onSave={async (form) => { await cashAPI.transfer(form); toast.success('Saved'); load(); }} />}
      <PageHeader title="Bank and cash" description={data.accounts.length ? `${formatMoney(data.total, 'PKR')} in total` : 'The balance of every bank account, wallet and cash box'} actions={<>{!!active.length && <button type="button" onClick={() => setMoving(true)} className="btn-secondary"><ArrowLeftRight size={16} strokeWidth={1.5} /> Move money</button>}{add}</>} />
      <div className="space-y-6">
        <Card flush>
          <DataTable
            label="Accounts"
            rows={shown}
            columns={[
              { label: 'Account', cell: (a) => <button type="button" onClick={() => router.push(`${base}&open=${a._id}`)} className="stretch text-left"><span className="block font-medium">{a.name}</span><span className="block text-[13px] text-ink-3">{KIND_SHORT[a.kind]}{a.archived ? ', hidden' : ''}</span></button> },
              { label: `${formatMonth(last)} statement`, cell: (a) => (a.openingDate > lastDayOf(last) ? '—' : a.statement?.covered || a.checks.some((c) => c.month === last) ? <Badge tone="good" dot>Compared</Badge> : <Badge tone="warn" dot>Not compared yet</Badge>) },
              { label: 'Balance', right: true, cell: (a) => <span className={`whitespace-nowrap font-medium ${a.balance < 0 ? 'text-bad' : 'text-ink'}`}>{formatMoney(a.balance, a.currency)}{a.currency !== 'PKR' && <span className="block text-[13px] font-normal text-ink-3">{formatMoney(a.balancePKR, 'PKR')}</span>}</span> },
            ]}
            actions={(a) => <><IconButton icon={Pencil} label={`Edit ${a.name}`} onClick={() => setEditing(a)} /><IconButton icon={Trash2} label={`Delete ${a.name}`} disabled={busy} onClick={() => remove(a)} /></>}
            empty={<Empty title="No accounts yet">Add each bank account, wallet and cash box with its balance today. From then on, payments, bills and salaries keep it up to date.</Empty>}
          />
          {data.accounts.length > active.length && <div className="border-t border-line p-3 text-center"><button type="button" onClick={() => setHidden((v) => !v)} className="btn-quiet btn-sm">{hidden ? 'Hide accounts not in use' : 'Show accounts not in use'}</button></div>}
        </Card>
        {!!data.accounts.length && (data.unlinked ? <Unlinked rows={data.unlinked} accounts={active} busy={busy} run={run} /> : <Loading />)}
      </div>
    </>
  );
}
