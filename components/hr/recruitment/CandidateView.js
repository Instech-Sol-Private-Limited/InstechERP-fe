'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { recruitmentAPI } from '../../../lib/api';
import { RECOMMENDATIONS, SCORES, SOURCES, STAGES, nameIn } from '../../../lib/hr';
import { formatDay, formatMoment, plural, sentence, shortDate, statusLabel } from '../../../lib/people';
import { canSeeSalaries, hasFullAccess, runsHr } from '../../../lib/roles';
import { useConfirm } from '../../Confirm';
import RecordForm from '../../RecordForm';
import { companyEmailField, useCompanyEmail, wantedEmail } from '../CompanyEmail';
import { useSignInDetails } from '../SignInDetails';
import { Badge, Card, Empty, PageHeader, StatusBadge } from '../../ui';
import { CandidateForm, InterviewForm, OfferForm, ScorecardForm } from './forms';

const pkr = (value) => `PKR ${Number(value).toLocaleString()}`;
const OFFER_STEPS = [['waiting', 'With the Operations Manager'], ['approved', 'Approved, ready to send'], ['sent', 'Sent, waiting for an answer'], ['accepted', 'Accepted'], ['declined', 'Declined']];

function Scorecards({ candidate: c, opening, user, onScore }) {
  const mine = c.scorecards.find((s) => s.by?._id === user._id);
  const open = STAGES.some(([id]) => id === c.stage);
  const action = open && <button type="button" onClick={onScore} className={c.mustScore ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}>{mine ? 'Edit my scorecard' : 'Add my scorecard'}</button>;
  return (
    <Card title="Scorecards" description={c.mustScore && c.scorecardCount ? `${plural(c.scorecardCount, 'scorecard')} from others. You see them once you add yours` : undefined} action={action} flush>
      {c.scorecards.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {c.scorecards.map((s) => (
            <li key={s.by?._id || s.at} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-medium">{s.by?.name || 'Former user'} <span className="font-normal text-ink-3">{shortDate(s.at)}</span></p>
                <Badge tone={{ strong_yes: 'good', yes: 'good', no: 'bad', strong_no: 'bad' }[s.recommendation]} dot>{nameIn(RECOMMENDATIONS, s.recommendation)}</Badge>
              </div>
              <dl className="mt-3 space-y-2">
                {s.scores.map((x) => <div key={x.criterion}><dt className="text-ink-2">{x.criterion}: <span className="font-medium text-ink">{nameIn(SCORES, x.score)}</span></dt><dd className="break-words text-ink-3">{x.evidence}</dd></div>)}
              </dl>
              {s.notes && <p className="mt-2 break-words text-ink-2">{s.notes}</p>}
            </li>
          ))}
        </ul>
      ) : <Empty title={c.scorecardCount ? 'Waiting for yours' : 'No scorecards yet'}>{opening.criteria.length ? `Scored on ${opening.criteria.join(', ')}.` : null}</Empty>}
    </Card>
  );
}

function Offer({ candidate: c, user, busy, run, onPrepare }) {
  const confirm = useConfirm();
  const router = useRouter();
  const [signInDetails, showLogin] = useSignInDetails();
  const welcome = useCompanyEmail(user);
  const [hiring, setHiring] = useState(false);
  const o = c.offer;
  const isHr = runsHr(user);
  const status = o.status;
  const set = (next, message, extra) => run(() => recruitmentAPI.setOfferStatus(c._id, { status: next, ...extra }), message);
  const sendBack = async () => {
    const comment = await confirm({ title: 'Send this offer back?', action: 'Send back', danger: false, input: { label: 'What should change', required: true } });
    if (comment) run(() => recruitmentAPI.answerOffer(c._id, { approve: false, comment }), 'Sent back to HR');
  };
  const declined = async () => {
    const reason = await confirm({ title: `${c.name} said no?`, body: 'They leave the list for this position.', action: 'Save', danger: false, input: { label: 'Why, if they told you' } });
    if (reason !== null) set('declined', 'Saved', { reason });
  };
  const about = `This adds them to Employees with the salary from the offer, and starts their onboarding for ${formatDay(o.joiningDate)}. Their login is made too.`;
  const hireNow = async (wanted) => {
    let made;
    const done = await run(async () => { made = (await recruitmentAPI.hire(c._id, { wantedEmail: wanted })).data.data; }, `${c.name} is hired`);
    if (done) showLogin(c.name, made.login, () => router.push('/hr?tab=onboarding'), made.companyEmail);
    return done;
  };
  const hire = async () => {
    if (welcome.companyDomain) setHiring(true);
    else if (await confirm({ title: `Hire ${c.name}?`, body: about, action: 'Hire', danger: false })) hireNow();
  };
  if (!isHr) return null;
  const buttons = {
    waiting: hasFullAccess(user) && <><button type="button" disabled={busy} onClick={sendBack} className="btn-secondary btn-sm">Send back</button><button type="button" disabled={busy} onClick={() => run(() => recruitmentAPI.answerOffer(c._id, { approve: true }), 'Offer approved')} className="btn-primary btn-sm">Approve offer</button></>,
    approved: <button type="button" disabled={busy} onClick={() => set('sent', 'Marked as sent')} className="btn-primary btn-sm">I have sent it</button>,
    sent: <><button type="button" disabled={busy} onClick={declined} className="btn-secondary btn-sm">They said no</button><button type="button" disabled={busy} onClick={() => set('accepted', 'Offer accepted')} className="btn-primary btn-sm">They accepted</button></>,
    accepted: c.stage === 'offer' && <button type="button" disabled={busy} onClick={hire} className="btn-primary btn-sm">Hire and start onboarding</button>,
  }[status];
  return (
    <>
    {signInDetails}
    {hiring && <RecordForm title={`Hire ${c.name}?`} description={about} submitLabel="Hire" initial={{ emailKind: 'new' }} onClose={() => setHiring(false)} onSave={(form) => hireNow(wantedEmail(form, welcome, c.name))} sections={[{ fields: [companyEmailField({ setup: welcome, name: () => c.name })] }]} />}
    <Card title="Job offer" description={status === 'none' ? undefined : nameIn(OFFER_STEPS, status)} action={<>{c.stage !== 'hired' && status !== 'accepted' && status !== 'declined' && status !== 'none' && <button type="button" onClick={onPrepare} className="btn-quiet btn-sm">Change</button>}{buttons}</>}>
      {status === 'none' && o.comment && <p className="mb-4 rounded-lg bg-warn-tint px-3 py-2 text-warn">Changes requested: {o.comment}</p>}
      {o.salary ? (
        <dl className="grid gap-4 sm:grid-cols-3">
          {[['Monthly salary', pkr(o.salary)], ['Joining date', formatDay(o.joiningDate)], ['Probation', o.probationMonths ? plural(o.probationMonths, 'month') : 'None'], o.terms && ['Other terms', o.terms]].filter(Boolean).map(([label, value]) => <div key={label} className={label === 'Other terms' ? 'sm:col-span-3' : ''}><dt className="text-[13px] text-ink-3">{label}</dt><dd className="whitespace-pre-line break-words font-medium">{value}</dd></div>)}
        </dl>
      ) : null}
      {status === 'none' && <button type="button" onClick={onPrepare} className={`btn-secondary ${o.salary ? 'mt-4' : ''}`}>{o.salary ? 'Change the offer' : 'Prepare an offer'}</button>}
    </Card>
    </>
  );
}

export default function CandidateView({ candidate: c, opening, options, user, busy, run, load, base }) {
  const confirm = useConfirm();
  const router = useRouter();
  const [form, setForm] = useState(null);
  const isHr = runsHr(user);
  const open = STAGES.some(([id]) => id === c.stage);
  const back = opening.leads ? { href: `${base}&open=${opening._id}`, label: opening.title } : { href: base, label: 'Hiring' };
  const close = () => setForm(null);
  const save = (call, message) => async (data) => {
    await call(data);
    toast.success(message);
    load();
  };
  const move = async (stage) => {
    const leaving = { rejected: ['Turn down this candidate?', 'Turn down'], withdrawn: ['Has this candidate dropped out?', 'Save'] }[stage];
    let reason = '';
    if (leaving) {
      reason = await confirm({ title: leaving[0], body: 'Keep it about the job: skills, experience, availability.', action: leaving[1], danger: false, input: { label: 'Reason', required: true } });
      if (!reason) return;
    }
    run(() => recruitmentAPI.move(c._id, { stage, reason }), leaving ? 'Saved' : `Moved to ${stage}`);
  };
  const remove = async () => {
    if (!(await confirm({ title: `Delete ${c.name}?`, body: 'Their details, interviews and scorecards are deleted. This cannot be undone.' }))) return;
    if (await run(() => recruitmentAPI.deleteCandidate(c._id), 'Candidate deleted')) router.push(back.href);
  };
  const planned = c.interviews.filter((i) => i.status === 'planned').sort((a, b) => new Date(a.at) - new Date(b.at));
  const link = (href, text) => href && <a href={href} target="_blank" rel="noreferrer" className="link">{text}</a>;

  return (
    <>
      {form === 'edit' && <CandidateForm candidate={c} user={user} onClose={close} onSave={save((d) => recruitmentAPI.updateCandidate(c._id, d), 'Candidate updated')} />}
      {form === 'interview' && <InterviewForm candidate={c} opening={opening} options={options} onClose={close} onSave={save((d) => recruitmentAPI.addInterview(c._id, d), 'Interview planned')} />}
      {form === 'score' && <ScorecardForm candidate={c} opening={opening} mine={c.scorecards.find((s) => s.by?._id === user._id)} onClose={close} onSave={save((d) => recruitmentAPI.score(c._id, d), 'Scorecard saved')} />}
      {form === 'offer' && <OfferForm candidate={c} opening={opening} onClose={close} onSave={save((d) => recruitmentAPI.offer(c._id, d), 'Offer saved')} />}
      <PageHeader
        title={c.name}
        back={back}
        description={`${opening.title}${opening.department ? `, ${opening.department}` : ''}`}
        actions={isHr && (
          <>
            {c.stage !== 'hired' && <button type="button" disabled={busy} onClick={remove} className="btn-quiet">Delete</button>}
            <button type="button" onClick={() => setForm('edit')} className="btn-secondary">Edit</button>
            <Link href={`/email?about=candidate&record=${c._id}`} className="btn-secondary">Write an email</Link>
            {open && <button type="button" onClick={() => setForm('interview')} className="btn-primary">Plan an interview</button>}
          </>
        )}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          {(open || c.stage === 'hired') && <Offer candidate={c} user={user} busy={busy} run={run} onPrepare={() => setForm('offer')} />}
          <Card title="Interviews" flush>
            {planned.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {planned.map((i) => (
                  <li key={i._id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <p className="font-medium">{i.title}, {formatMoment(i.at)}</p>
                      <p className="text-ink-2">{i.interviewers.map((p) => p.name).join(', ')}</p>
                      {i.place && <p className="break-words text-ink-3">{/^https?:\/\/\S+$/.test(i.place) ? link(i.place, 'Open the meeting link') : i.place}</p>}
                    </div>
                    {isHr && open && new Date(i.at) > new Date() && <button type="button" disabled={busy} onClick={() => run(() => recruitmentAPI.cancelInterview(c._id, i._id), 'Interview cancelled')} className="btn-quiet btn-sm">Cancel</button>}
                  </li>
                ))}
              </ul>
            ) : <Empty title="No interviews planned" />}
          </Card>
          <Scorecards candidate={c} opening={opening} user={user} onScore={() => setForm('score')} />
        </div>
        <Card title="Details">
          <dl className="space-y-4">
            <div>
              <dt className="mb-1.5 text-[13px] text-ink-3">Stage</dt>
              <dd>
                {isHr && c.stage !== 'hired' ? (
                  <select aria-label="Stage" className="input" disabled={busy} value={c.stage} onChange={(e) => move(e.target.value)}>
                    {STAGES.map(([id, label]) => <option key={id} value={id} disabled={id === 'offer'}>{label}{id === 'offer' && c.stage !== 'offer' ? ' (prepare an offer)' : ''}</option>)}
                    <option value="rejected">Turned down</option>
                    <option value="withdrawn">Dropped out</option>
                  </select>
                ) : <StatusBadge status={c.stage} />}
                {c.stageReason && <p className="mt-1.5 break-words text-ink-2">{c.stageReason}</p>}
              </dd>
            </div>
            {[
              ['Email', c.email && <a key="e" className="link break-all" href={`mailto:${c.email}`}>{c.email}</a>],
              ['Phone', c.phone],
              ['CV', link(c.cvLink, 'Open CV')],
              ['Profile', link(c.portfolioLink, 'Open profile')],
              ['Found through', `${nameIn(SOURCES, c.source)}${c.referredBy ? `, ${c.referredBy}` : ''}`],
              ['Applied', formatDay(c.appliedOn)],
              ['Notice period', c.noticeDays !== null && c.noticeDays !== undefined && plural(c.noticeDays, 'day')],
              canSeeSalaries(user) && ['Expected salary', c.expectedSalary && pkr(c.expectedSalary)],
              canSeeSalaries(user) && ['HR notes', c.notes],
            ].filter(Boolean).map(([label, value]) => <div key={label}><dt className="text-[13px] text-ink-3">{label}</dt><dd className="whitespace-pre-line break-words">{value || '—'}</dd></div>)}
            <div>
              <dt className="text-[13px] text-ink-3">History</dt>
              <dd><ul className="space-y-1">{c.stages.map((s, i) => <li key={i} className="text-ink-2">{statusLabel(s.stage) || sentence(s.stage)}, {shortDate(s.at)}{s.by?.name ? <span className="text-ink-3"> by {s.by.name}</span> : null}</li>)}</ul></dd>
            </div>
          </dl>
        </Card>
      </div>
    </>
  );
}
