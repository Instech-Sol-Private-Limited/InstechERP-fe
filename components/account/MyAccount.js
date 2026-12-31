'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Camera, Eye, EyeOff, Pencil } from 'lucide-react';
import { accountAPI, authAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { usePictures } from '../../contexts/PicturesContext';
import { useRecords } from '../../hooks/useRecords';
import { formatMoney } from '../../lib/currency';
import { EMPLOYMENT_TYPES } from '../../lib/hr';
import { ROLE_LABELS } from '../../lib/nav';
import { errorText, formatDay, localToday, plural, shiftDays, shiftHours, shortDate } from '../../lib/people';
import { squarePicture } from '../../lib/picture';
import { worksInDevelopment } from '../../lib/roles';
import PasswordForm from '../PasswordForm';
import RecordForm from '../RecordForm';
import { Avatar, Badge, Card, LoadError, PageLoading } from '../ui';

const longDay = (value) => (value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');

function timeHere(joined) {
  const from = new Date(joined);
  const now = new Date();
  const months = (now.getFullYear() - from.getUTCFullYear()) * 12 + now.getMonth() - from.getUTCMonth() - (now.getDate() < from.getUTCDate() ? 1 : 0);
  if (months < 1) return 'New this month';
  return [months >= 12 && plural(Math.floor(months / 12), 'year'), months % 12 && plural(months % 12, 'month')].filter(Boolean).join(' and ');
}

function Facts({ rows }) {
  return (
    <dl className="grid grid-cols-2 gap-x-5 gap-y-5 sm:gap-x-8">
      {rows.filter(Boolean).map(([label, value, note]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[14px] text-ink-3">{label}</dt>
          <dd className={`break-words ${value ? 'font-medium' : 'text-ink-3'}`}>{value || 'Not added yet'}</dd>
          {note && <dd className="text-[14px] text-ink-3">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

function PictureButtons({ has }) {
  const input = useRef(null);
  const [saving, setSaving] = useState(false);
  const change = async (work, message) => {
    setSaving(true);
    try {
      await work();
      window.dispatchEvent(new Event('pictures-changed'));
      toast.success(message);
    } catch (err) {
      toast.error(errorText(err, err.response ? 'Could not save the picture' : err.message));
    } finally {
      setSaving(false);
    }
  };
  const choose = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) change(async () => accountAPI.savePicture(await squarePicture(file)), 'Picture saved');
  };
  return (
    <>
      <input ref={input} type="file" accept="image/*" onChange={choose} className="hidden" aria-label="Your picture" />
      <button type="button" disabled={saving} onClick={() => input.current.click()} className="btn bg-white text-ink hover:bg-dept-tint"><Camera size={17} strokeWidth={1.75} /> {saving ? 'Saving…' : has ? 'Change picture' : 'Add your picture'}</button>
      {has && <button type="button" disabled={saving} onClick={() => change(() => accountAPI.removePicture(), 'Picture removed')} className="btn bg-white/15 text-white hover:bg-white/25">Remove</button>}
    </>
  );
}

function Salary({ data }) {
  const [shown, setShown] = useState(false);
  return (
    <Card title="Salary" action={<button type="button" aria-pressed={shown} onClick={() => setShown(!shown)} className="btn-quiet btn-sm">{shown ? <EyeOff size={16} strokeWidth={1.75} /> : <Eye size={16} strokeWidth={1.75} />} {shown ? 'Hide' : 'Show'}</button>}>
      <p className="text-[30px] font-medium leading-10 tracking-[-.03em]">{!data.salary ? 'Not set yet' : shown ? formatMoney(data.salary, 'PKR') : 'Rs ••••••'}</p>
      <p className="text-ink-3">Base salary each month, before tax</p>
      <div className="mt-5"><Facts rows={[['Paid to', data.bank && `${data.bank.name || 'Account'} ending in ${data.bank.ending}`, data.bank?.title]]} /></div>
      <Link href="/portal?tab=payslips" className="btn-secondary mt-5">My payslips</Link>
    </Card>
  );
}

const LEVELS = ['Want to learn it', 'With help', 'On my own', 'Can teach it'];

// Who somebody is at the company, in one place. A login without an employee record only has its sign-in details.
export default function MyAccount() {
  const { user, updateUser } = useAuth();
  const pictures = usePictures();
  const { data, failed, load } = useRecords(accountAPI.mine);
  const [editing, setEditing] = useState(false);
  const [password, setPassword] = useState(false);
  if (failed && !data) return <LoadError what="your account" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { job, personal } = data;
  const edit = <button type="button" onClick={() => setEditing(true)} className="btn-quiet btn-sm"><Pencil size={16} strokeWidth={1.75} /> {personal ? 'Edit' : 'Change my name'}</button>;
  const save = async ({ name, ...details }) => {
    if (name.trim() !== user.name) updateUser((await authAPI.updateProfile({ name })).data.user);
    if (personal) await accountAPI.update(details);
    toast.success('Details saved');
    load();
  };
  return (
    <div className="space-y-10">
      {editing && (
        <RecordForm
          title="Edit your details"
          initial={{ name: user.name, ...personal }}
          onClose={() => setEditing(false)}
          onSave={save}
          sections={[
            { fields: [
              { name: 'name', label: 'Name shown in the ERP', required: true, maxLength: 60, wide: true, autoComplete: 'name' },
              personal && { name: 'contactNumber', label: 'Phone', type: 'tel', maxLength: 40, optional: true },
              personal && { name: 'birthday', label: 'Birthday', type: 'date', max: localToday(), optional: true },
              personal && { name: 'address', label: 'Home address', type: 'textarea', maxLength: 300, rows: 2, wide: true, optional: true },
            ] },
            personal && { title: 'Whom to call in an emergency', fields: [
              { name: 'emergencyName', label: 'Name', maxLength: 90, optional: true, hint: 'For example "Sara, my sister"' },
              { name: 'emergencyPhone', label: 'Phone', type: 'tel', maxLength: 40, optional: true },
            ] },
          ].filter(Boolean)}
        />
      )}
      <section className="flex flex-col gap-6 rounded-xl bg-dept p-6 text-white sm:flex-row sm:items-center md:p-8">
        <Avatar name={user.name} className="h-28 w-28 rounded-xl text-[34px]" />
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-[26px] leading-8 text-white md:text-[32px] md:leading-10">{user.name}</h2>
          <p className="mt-1">{job?.designation || ROLE_LABELS[user.role]}</p>
          <div className="mt-4 flex flex-wrap gap-2"><PictureButtons has={!!pictures[user.name]} /></div>
        </div>
      </section>

      <div className="grid items-start gap-10 lg:grid-cols-2">
        <div className="space-y-10">
          <Card title={job ? 'My job' : 'My login'} action={!personal && edit}>
            <Facts
              rows={job ? [
                ['Designation', job.designation],
                ['Department', job.department],
                ['Manager', job.manager || 'None'],
                ['Role in the ERP', ROLE_LABELS[user.role]],
                ['Joined', longDay(job.joined), job.joined && timeHere(job.joined)],
                ['Contract', Object.fromEntries(EMPLOYMENT_TYPES)[job.employmentType], job.probationEndsOn && `Probation until ${longDay(job.probationEndsOn)}`],
                job.shift && ['Shift', shiftHours(job.shift), shiftDays(job.shift)],
                ['Work location', job.workLocation || 'Office'],
              ] : [['Role in the ERP', ROLE_LABELS[user.role]], ['Since', shortDate(user.createdAt)], ['Email', user.email]]}
            />
            {job && <p className="mt-5 text-[14px] text-ink-3">HR keeps this part. {job.active && <Link href="/portal?tab=requests&add=1" className="link">Ask for a change</Link>}</p>}
          </Card>
          {personal && (
            <Card title="Personal details" action={edit}>
              <Facts
                  rows={[
                    ['Sign-in email', user.email],
                    ['Phone', personal.contactNumber],
                    ['Home address', personal.address],
                    ['Birthday', personal.birthday && formatDay(personal.birthday).replace(/^\w+, /, '')],
                    ['Emergency contact', personal.emergencyName || personal.emergencyPhone, personal.emergencyName && personal.emergencyPhone],
                    ['CNIC', data.hasCnic && 'HR has it'],
                  ]}
                />
                <p className="mt-5 text-[14px] text-ink-3">Only you, HR and the management see these details.</p>
            </Card>
          )}
        </div>
        <div className="space-y-10">
          {job && <Salary data={data} />}
          {job && worksInDevelopment(user) && (
            <Card title="My skills" action={<Link href="/development?tab=skills" className="link">Add or change</Link>} flush>
              {data.skills.length ? (
                <ul className="divide-y divide-line">
                  {data.skills.map((s) => (
                    <li key={s._id} className="flex items-center justify-between gap-4 px-5 py-3">
                      <span className="min-w-0 break-words font-medium">{s.name}<span className="block text-[14px] font-normal text-ink-3">{LEVELS[s.confirmed ?? s.level]}</span></span>
                      {s.level > 0 && <Badge tone={s.confirmed === null ? 'warn' : 'good'} dot>{s.confirmed === null ? 'To confirm' : 'Confirmed'}</Badge>}
                    </li>
                  ))}
                </ul>
              ) : <p className="px-5 pt-4 text-ink-3">Write down what you can do. Your manager confirms it.</p>}
            </Card>
          )}
          {!!data.assets?.length && (
            <Card title="Company property I have" flush>
              <ul className="divide-y divide-line">
                {data.assets.map((a) => <li key={a._id} className="flex items-center justify-between gap-4 px-5 py-3"><span className="min-w-0 break-words font-medium">{a.name}{a.tag && <span className="block text-[14px] font-normal text-ink-3">{a.tag}</span>}</span><span className="shrink-0 text-[14px] text-ink-3">Since {shortDate(a.givenOn)}</span></li>)}
              </ul>
            </Card>
          )}
          {password ? <PasswordForm onDone={() => setPassword(false)} /> : (
            <Card title="Password" action={<button type="button" onClick={() => setPassword(true)} className="btn-quiet btn-sm">Change</button>}>
              <p className="text-ink-2">Choose one that you don&apos;t use anywhere else.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
