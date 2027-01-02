'use client';

import toast from 'react-hot-toast';
import { statementsAPI } from '../../lib/api';
import { formatMoney } from '../../lib/currency';
import { localToday, plural, shortDate } from '../../lib/people';
import { daysOf, guessColumns, namesOf, readRows, rememberedColumns, turnedAround } from '../../lib/statements';
import RecordForm, { FieldGrid } from '../RecordForm';

const KEYS = ['day', 'text', 'out', 'in', 'amount', 'side', 'balance'];
// The columns that count, as numbers. Two columns or one signed amount, never both.
const columnsOf = (form) => Object.fromEntries(KEYS.map((k) => [k, form[k] === '' || (form.layout === 'one' ? ['out', 'in'] : ['amount', 'side']).includes(k) ? -1 : Number(form[k])]));

function startFrom({ headings, rows, period }, account) {
  const saved = rememberedColumns(headings, account.statementColumns);
  const columns = saved || guessColumns(headings, rows);
  if (!saved && columns.out >= 0 && turnedAround(rows, columns)) Object.assign(columns, { out: columns.in, in: columns.out });
  const form = Object.fromEntries(KEYS.map((k) => [k, columns[k] >= 0 ? String(columns[k]) : '']));
  return { ...form, layout: columns.amount >= 0 ? 'one' : 'two', ...daysOf(readRows(rows, columns).rows, period, localToday()), closing: '' };
}

function Preview({ read, account }) {
  const show = (n) => (n === null ? '' : formatMoney(n, account.currency));
  if (!read.rows.length) return <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">No rows with a date and an amount yet. Choose the columns above.</p>;
  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-lg border border-line">
        {read.rows.slice(0, 4).map((r, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <div key={i} className="flex items-start justify-between gap-4 border-b border-line px-4 py-2.5 last:border-0">
            <span className="min-w-0"><span className="block break-words">{r.text || 'No text'}</span><span className="block text-[13px] text-ink-3">{shortDate(r.day)}</span></span>
            <span className="shrink-0 text-right"><span className={`block whitespace-nowrap font-medium ${r.amount > 0 ? 'text-brand' : 'text-ink'}`}>{r.amount > 0 ? '+' : ''}{show(r.amount)}</span>{r.balance !== null && <span className="block whitespace-nowrap text-[13px] text-ink-3">Balance {show(r.balance)}</span>}</span>
          </div>
        ))}
      </div>
      <p className="text-[13px] text-ink-3">{plural(read.rows.length, 'row')} in this file{read.rows.length > 4 ? '. These are the first ones' : ''}.</p>
      {read.wrong > 0 && <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">The balance does not follow from the amounts in {plural(read.wrong, 'place')}. Check which column is money out and which is money in.</p>}
      {read.left.length > 0 && <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">{plural(read.left.length, 'row has an amount but no date and is', 'rows have an amount but no date and are')} left out: {read.left.slice(0, 2).join('; ')}</p>}
    </div>
  );
}

// Says which column is which. The rows are read here in the browser; only they are sent.
export default function StatementUpload({ account, file, onClose, onDone }) {
  const { headings, rows, name, period } = file;
  const options = (none) => [['', none], ...headings.map((h, i) => [String(i), h])];
  const readOf = (form) => readRows(rows, columnsOf(form));
  const upload = async (form) => {
    const columns = columnsOf(form);
    const read = readRows(rows, columns);
    const { data } = await statementsAPI.upload(account._id, { name, rows: read.rows, from: form.from, until: form.until, balance: form.closing === '' ? null : Number(form.closing), columns: namesOf(headings, columns) });
    const { added, known, early, matched } = data.data;
    toast.success([added ? `${plural(added, 'new row')}, ${matched} matched` : 'Every row was already here', added && known ? `${known} already here` : '', early ? `${early} from before the account was used` : ''].filter(Boolean).join(', '));
    onDone();
  };
  return (
    <RecordForm
      title="Upload the statement"
      description={name}
      submitLabel="Upload"
      initial={startFrom(file, account)}
      derive={(patch, form) => (KEYS.concat('layout').some((k) => k in patch) ? daysOf(readOf({ ...form, ...patch }).rows, period, localToday()) : {})}
      onClose={onClose}
      onSave={upload}
      sections={(form) => {
        const days = daysOf(readOf(form).rows);
        const split = form.layout === 'two';
        return [
          { title: 'Which column is which', fields: [
            { name: 'columns', wide: true, render: (now, set) => (
              <FieldGrid
                form={now}
                set={set}
                fields={[
                  { name: 'day', label: 'Date', required: true, options: options('Choose a column') },
                  { name: 'text', label: 'Text', optional: true, options: options('None') },
                  { name: 'layout', label: 'Amounts', wide: true, options: [['two', 'Two columns, out and in'], ['one', 'One column for both']] },
                  split && { name: 'out', label: 'Money out', required: true, options: options('Choose a column') },
                  split && { name: 'in', label: 'Money in', required: true, options: options('Choose a column') },
                  !split && { name: 'amount', label: 'Amount', required: true, options: options('Choose a column'), hint: 'Money out has a minus, brackets or Dr' },
                  !split && { name: 'side', label: 'Dr or Cr', optional: true, options: options('In the amount itself') },
                  { name: 'balance', label: 'Balance', optional: true, options: options('None'), wide: true, hint: 'Shows whether the ERP has the same balance as the bank' },
                  { name: 'from', label: 'The statement starts on', type: 'date', required: true, max: days.from || undefined },
                  { name: 'until', label: 'It ends on', type: 'date', required: true, min: days.until || undefined, max: localToday(), hint: 'Later than the last row if nothing happened after it' },
                  form.balance === '' && { name: 'closing', label: `Balance on that day (${account.currency})`, type: 'number', min: undefined, optional: true },
                ]}
              />
            ) },
          ] },
          { title: 'What the ERP reads', fields: [{ name: 'preview', wide: true, render: (now) => <Preview read={readOf(now)} account={account} /> }] },
        ];
      }}
    />
  );
}
