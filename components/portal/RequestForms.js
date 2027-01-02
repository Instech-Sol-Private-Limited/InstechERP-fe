'use client';

import toast from 'react-hot-toast';
import { portalAPI } from '../../lib/api';
import { CORRECTION_REASONS, DESK_NAMES, EMPLOYEE_TOPICS, PAY_TOPICS, clock } from '../../lib/requests';
import { plural, thisMonth } from '../../lib/people';
import FilePick from '../documents/FilePick';
import RecordForm from '../RecordForm';
import { useUploads } from '../requests/ReplyForm';

const linkField = (label) => ({ name: 'link', label, type: 'url', wide: true, optional: true, maxLength: 500, placeholder: 'https://', hint: 'For example a photo or message on Google Drive' });

// `day` is a row of the timesheet, or empty when they still have to choose one.
export function CorrectionForm({ day, rules, onClose, onDone }) {
  const reason = !day ? 'forgot_out' : !day.checkIn ? 'forgot_both' : day.checkOut ? 'wrong_status' : 'forgot_out';
  const left = rules?.correctionLimit ? Math.max(rules.correctionLimit - rules.used, 0) : null;
  return (
    <RecordForm
      title="Correct a day"
      description="It changes in your timesheet once it is approved. What the device recorded is kept"
      submitLabel="Send for approval"
      initial={{ date: day?.date || '', reason, checkIn: clock(day?.checkIn), checkOut: clock(day?.checkOut), halfDay: day?.status === 'half_day', note: '', link: '' }}
      onClose={onClose}
      onSave={async (form) => {
        await portalAPI.askCorrection(form);
        toast.success('Correction sent for approval');
        onDone();
      }}
      sections={(form) => [{ fields: [
        { name: 'date', label: 'Day', type: 'date', required: true, wide: true, hint: rules && `Up to ${plural(rules.correctionDays, 'day')} back${left === null ? '' : `. ${plural(left, 'correction')} left this month; device problems do not count`}` },
        { name: 'reason', label: 'What happened', options: CORRECTION_REASONS, wide: true },
        { name: 'checkIn', label: 'You came at', type: 'time', required: true, hint: 'Office time' },
        { name: 'checkOut', label: 'You left at', type: 'time', required: true },
        { name: 'halfDay', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={f.halfDay} onChange={(e) => set({ halfDay: e.target.checked })} /> It was a half day</label> },
        { name: 'note', label: 'Explanation', type: 'textarea', wide: true, maxLength: 500, ...(['other', 'wrong_status', 'client_visit'].includes(form.reason) ? { required: true } : { optional: true }) },
        linkField('Proof'),
      ] }]}
    />
  );
}

export function SalaryQuestionForm({ month, onClose, onDone }) {
  return (
    <RecordForm
      title="Ask about your salary"
      description="Goes straight to Accounts. Your manager does not see it"
      submitLabel="Send to Accounts"
      initial={{ month: month || thisMonth(), topic: 'unpaid_days', details: '', link: '' }}
      onClose={onClose}
      onSave={async (form) => {
        await portalAPI.askAboutSalary(form);
        toast.success('Sent to Accounts');
        onDone();
      }}
      sections={[{ fields: [
        { name: 'month', label: 'Salary of', type: 'month', required: true, max: thisMonth() },
        { name: 'topic', label: 'What is wrong', options: PAY_TOPICS },
        { name: 'details', label: 'Describe it', type: 'textarea', required: true, wide: true, maxLength: 1000, rows: 5, placeholder: 'Which days or amounts, and what you expected', ai: false },
        linkField('Proof'),
      ] }]}
    />
  );
}

export function AskForm({ desk = 'hr', onClose, onDone }) {
  const uploads = { hr: useUploads({ desk: 'hr' }), accounts: useUploads({ desk: 'accounts' }), operations: useUploads({ desk: 'operations' }) };
  return (
    <RecordForm
      title="Ask HR, Accounts or Operations"
      submitLabel="Send"
      initial={{ desk, topic: EMPLOYEE_TOPICS[desk][0][0], title: '', text: '', link: '', urgent: false, files: [] }}
      derive={(patch) => (patch.desk ? { topic: EMPLOYEE_TOPICS[patch.desk][0][0] } : {})}
      onClose={onClose}
      onSave={async ({ files, ...form }) => {
        await portalAPI.ask({ ...form, files: await uploads[form.desk]([['other', files]]) });
        toast.success(`Sent to ${DESK_NAMES[form.desk]}`);
        onDone();
      }}
      sections={(form) => [{ fields: [
        { name: 'desk', label: 'Who', options: [['hr', 'HR'], ['accounts', 'Accounts: salary and money'], ['operations', 'Operations: computer, internet, office']] },
        { name: 'topic', label: 'About', options: EMPLOYEE_TOPICS[form.desk] },
        { name: 'title', label: 'What do you need', required: true, wide: true, maxLength: 120 },
        { name: 'text', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 1000, ai: form.desk === 'accounts' ? null : {} },
        form.desk === 'operations' && { name: 'urgent', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={f.urgent} onChange={(e) => set({ urgent: e.target.checked })} /> Urgent: I cannot work until this is solved</label> },
        { name: 'files', wide: true, render: (f, set) => <FilePick compact multiple value={f.files} onChange={(files) => set({ files })} label="Add a file" /> },
      ] }]}
    />
  );
}
