'use client';

import RecordForm from '../../RecordForm';
import { EMPLOYMENT_TYPES, HIRE_REASONS, RECOMMENDATIONS, SCORES, SOURCES } from '../../../lib/hr';
import { ROLE_LABELS } from '../../../lib/nav';
import { canSeeSalaries, runsHr } from '../../../lib/roles';
import { localToday } from '../../../lib/people';

const blankOpening = { title: '', designation: '', department: '', manager: '', positions: 1, employmentType: 'full_time', location: '', reason: 'new_role', why: '', description: '', criteria: 'Technical skills\nProblem solving\nCommunication\nOwnership', neededBy: '', salaryMin: '', salaryMax: '' };

export function OpeningForm({ opening, options, user, onClose, onSave }) {
  const isHr = runsHr(user);
  const initial = { ...blankOpening, ...opening, manager: opening.manager?._id || opening.manager || '', designation: opening.designation?._id || opening.designation || '', criteria: opening.criteria ? opening.criteria.join('\n') : blankOpening.criteria, salaryMin: opening.salaryMin ?? '', salaryMax: opening.salaryMax ?? '' };
  const save = (form) => {
    const data = Object.fromEntries(Object.keys(blankOpening).map((k) => [k, form[k]]));
    data.criteria = form.criteria.split('\n').map((c) => c.trim()).filter(Boolean);
    data.positions = Number(form.positions || 1);
    if (!canSeeSalaries(user)) {
      delete data.salaryMin;
      delete data.salaryMax;
    }
    return onSave(data);
  };
  return (
    <RecordForm
      title={opening._id ? `Edit ${opening.title}` : isHr ? 'New position' : 'Request a new position'}
      description={opening._id ? undefined : isHr ? 'The Operations Manager opens it' : 'HR checks it, then the Operations Manager opens it'}
      submitLabel={opening._id ? 'Save changes' : 'Send'}
      initial={initial}
      onClose={onClose}
      onSave={save}
      derive={(patch, form) => {
        const d = options.designations.find((x) => x._id === patch.designation);
        return d ? { title: form.title || d.name, department: d.department || form.department } : null;
      }}
      sections={[
        {
          title: 'The job',
          fields: [
            { name: 'designation', label: 'Designation', wide: true, options: [['', 'Choose later'], ...options.designations.map((d) => [d._id, d.name])], hint: 'Whoever is hired gets the login that belongs to it' },
            { name: 'title', label: 'Job title', required: true, wide: true, maxLength: 90, placeholder: 'React developer' },
            { name: 'department', label: 'Department', list: 'hiring-departments', required: true, maxLength: 80 },
            isHr && { name: 'manager', label: 'Manager', options: [['', 'Choose later'], ...options.managers.map((m) => [m._id, `${m.name}, ${ROLE_LABELS[m.role]}`])] },
            { name: 'positions', label: 'How many people', type: 'number', min: 1, max: 100, step: 1, required: true },
            { name: 'employmentType', label: 'Type', options: EMPLOYMENT_TYPES },
            { name: 'location', label: 'Location', optional: true, maxLength: 80, placeholder: 'Office, remote or both' },
            { name: 'neededBy', label: 'Needed by', type: 'date', optional: true },
          ].filter(Boolean),
        },
        {
          title: 'Why',
          fields: [
            { name: 'reason', label: 'Reason', options: HIRE_REASONS, wide: true },
            { name: 'why', label: 'Why it is needed', type: 'textarea', wide: true, required: !isHr, optional: isHr, maxLength: 1000, hint: 'What happens if nobody is hired' },
          ],
        },
        {
          title: 'What you look for',
          fields: [
            { name: 'description', label: 'Tasks and requirements', type: 'textarea', rows: 6, wide: true, optional: true, maxLength: 10000 },
            { name: 'criteria', label: 'What interviewers score, one per line', type: 'textarea', rows: 5, wide: true, hint: 'Decide this before the first interview, so every candidate is judged the same way' },
          ],
        },
        canSeeSalaries(user) && {
          title: 'Monthly salary (PKR)',
          fields: [
            { name: 'salaryMin', label: 'From', type: 'number', optional: true },
            { name: 'salaryMax', label: 'Up to', type: 'number', optional: true, hint: 'Managers do not see this' },
          ],
        },
      ].filter(Boolean)}
    />
  );
}

const blankCandidate = { name: '', email: '', phone: '', source: 'linkedin', referredBy: '', cvLink: '', portfolioLink: '', noticeDays: '', expectedSalary: '', notes: '', appliedOn: '' };

export function CandidateForm({ candidate, user, onClose, onSave }) {
  const pay = canSeeSalaries(user);
  const save = (form) => onSave(Object.fromEntries(Object.keys(blankCandidate).filter((k) => pay || !['expectedSalary', 'notes'].includes(k)).map((k) => [k, form[k] ?? ''])));
  return (
    <RecordForm
      title={candidate._id ? `Edit ${candidate.name}` : 'Add candidate'}
      submitLabel={candidate._id ? 'Save changes' : 'Add candidate'}
      initial={{ ...blankCandidate, appliedOn: localToday(), ...candidate }}
      onClose={onClose}
      onSave={save}
      sections={(form) => [
        {
          fields: [
            { name: 'name', label: 'Name', required: true, wide: true, maxLength: 90 },
            { name: 'email', label: 'Email', type: 'email', optional: true },
            { name: 'phone', label: 'Phone', type: 'tel', optional: true, maxLength: 40 },
            { name: 'source', label: 'Found through', options: SOURCES },
            { name: 'appliedOn', label: 'Applied on', type: 'date', required: true, max: localToday() },
            form.source === 'referral' && { name: 'referredBy', label: 'Referred by', wide: true, optional: true, maxLength: 90 },
            { name: 'cvLink', label: 'Link to the CV', type: 'url', wide: true, optional: true, placeholder: 'https://', hint: 'Put the file in your company drive and paste the link' },
            { name: 'portfolioLink', label: 'GitHub, LinkedIn or portfolio', type: 'url', wide: true, optional: true, placeholder: 'https://' },
            { name: 'noticeDays', label: 'Notice period, in days', type: 'number', step: 1, max: 365, optional: true },
            pay && { name: 'expectedSalary', label: 'Expected salary (PKR a month)', type: 'number', optional: true },
            pay && { name: 'notes', label: 'HR notes', type: 'textarea', wide: true, optional: true, maxLength: 2000, hint: 'Managers do not see these' },
          ].filter(Boolean),
        },
      ]}
    />
  );
}

export function InterviewForm({ candidate, opening, options, onClose, onSave }) {
  const picked = opening.manager?._id ? [opening.manager._id] : [];
  return (
    <RecordForm
      title={`Interview ${candidate.name}`}
      submitLabel="Plan interview"
      initial={{ title: candidate.interviews.length ? 'Second interview' : 'First interview', at: '', place: '', interviewers: picked.filter((id) => options.interviewers.some((i) => i._id === id)) }}
      onClose={onClose}
      onSave={(form) => onSave({ ...form, at: new Date(form.at).toISOString() })}
      sections={[
        {
          fields: [
            { name: 'title', label: 'What kind', required: true, maxLength: 80 },
            { name: 'at', label: 'When', type: 'datetime-local', required: true },
            { name: 'place', label: 'Room or meeting link', wide: true, optional: true, maxLength: 300 },
            {
              name: 'interviewers',
              wide: true,
              render: (form, set) => (
                <fieldset>
                  <legend className="mb-1.5 text-[13px] text-ink-2">Interviewers</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {options.interviewers.map((p) => (
                      <label key={p._id} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2">
                        <input type="checkbox" checked={form.interviewers.includes(p._id)} onChange={() => set({ interviewers: form.interviewers.includes(p._id) ? form.interviewers.filter((x) => x !== p._id) : [...form.interviewers, p._id] })} />
                        <span className="min-w-0"><span className="block truncate">{p.name}</span><span className="block text-[13px] text-ink-3">{ROLE_LABELS[p.role]}</span></span>
                      </label>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[13px] text-ink-3">They see this candidate under Hiring and fill in their own scorecard. Tell them yourself; the ERP does not send the invitation.</p>
                </fieldset>
              ),
            },
          ],
        },
      ]}
    />
  );
}

export function ScorecardForm({ candidate, opening, mine, onClose, onSave }) {
  const criteria = [...new Set([...opening.criteria, ...(mine?.scores || []).map((s) => s.criterion)])];
  const initial = { recommendation: mine?.recommendation || '', notes: mine?.notes || '' };
  criteria.forEach((c, i) => {
    const saved = mine?.scores.find((s) => s.criterion === c);
    initial[`score-${i}`] = saved?.score || '';
    initial[`evidence-${i}`] = saved?.evidence || '';
  });
  const save = (form) => onSave({ recommendation: form.recommendation, notes: form.notes, scores: criteria.map((criterion, i) => ({ criterion, score: Number(form[`score-${i}`]) || null, evidence: form[`evidence-${i}`] })) });
  return (
    <RecordForm
      title={`Your scorecard for ${candidate.name}`}
      description="You see what the others think after you have saved yours"
      submitLabel="Save scorecard"
      initial={initial}
      onClose={onClose}
      onSave={save}
      sections={(form) => [
        ...criteria.map((c, i) => ({
          title: c,
          fields: [
            { name: `score-${i}`, label: 'Score', options: [['', 'Not covered'], ...SCORES], wide: true },
            form[`score-${i}`] && { name: `evidence-${i}`, label: 'What they said or did', type: 'textarea', wide: true, required: true, maxLength: 1000 },
          ].filter(Boolean),
        })),
        {
          title: 'Overall',
          fields: [
            { name: 'recommendation', label: 'Would you hire them?', options: [['', 'Choose'], ...RECOMMENDATIONS], wide: true, required: true },
            { name: 'notes', label: 'Anything else', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
          ],
        },
      ]}
    />
  );
}

export function OfferForm({ candidate, opening, onClose, onSave }) {
  const o = candidate.offer || {};
  return (
    <RecordForm
      title={`Job offer for ${candidate.name}`}
      description="The Operations Manager approves it before it is sent"
      submitLabel="Save offer"
      initial={{ salary: o.salary ?? candidate.expectedSalary ?? '', joiningDate: o.joiningDate || '', probationMonths: o.probationMonths ?? 3, terms: o.terms || '' }}
      onClose={onClose}
      onSave={(form) => onSave({ ...form, salary: Number(form.salary), probationMonths: Number(form.probationMonths || 0) })}
      sections={(form) => [
        {
          fields: [
            { name: 'salary', label: 'Monthly salary (PKR)', type: 'number', required: true, hint: opening.salaryMax && Number(form.salary) > opening.salaryMax ? `Above the ${opening.salaryMax.toLocaleString()} planned for this position` : candidate.expectedSalary ? `They asked for ${candidate.expectedSalary.toLocaleString()}` : undefined },
            { name: 'joiningDate', label: 'Joining date', type: 'date', required: true },
            { name: 'probationMonths', label: 'Probation, in months', type: 'number', step: 1, max: 24 },
            { name: 'terms', label: 'Other terms', type: 'textarea', wide: true, optional: true, maxLength: 2000, placeholder: 'Benefits, equipment, working from home' },
          ],
        },
      ]}
    />
  );
}
