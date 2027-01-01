'use client';

import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Download } from 'lucide-react';
import qrcode from 'qrcode-generator';
import { authAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { errorText, shortDate } from '../../lib/people';
import PasswordInput from '../PasswordInput';
import RecordForm, { Field } from '../RecordForm';
import { Badge, Card } from '../ui';

export function CodeInput(props) {
  return <input className="input font-mono tracking-[.2em]" inputMode="numeric" autoComplete="one-time-code" maxLength={12} spellCheck={false} autoCapitalize="off" required {...props} />;
}

// Drawn in the browser: the secret in it never goes to another service.
function QrCode({ text }) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    let d = '';
    for (let y = 0; y < count; y += 1) for (let x = 0; x < count; x += 1) if (qr.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { size: count + 8, path: d };
  }, [text]);
  return <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR code for your authenticator app" shapeRendering="crispEdges" className="h-48 w-48 rounded-lg border border-line bg-white"><path d={path} fill="#000" /></svg>;
}

function Codes({ codes, onDone }) {
  const text = `Instech ERP recovery codes\nEach one works once, instead of the code from your phone.\n\n${codes.join('\n')}\n`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied');
    } catch {
      toast.error('Could not copy. Write them down instead');
    }
  };
  const download = () => {
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: 'instech-erp-recovery-codes.txt' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return (
    <div className="space-y-4">
      <div>
        <p className="font-semibold">Keep these recovery codes</p>
        <p className="text-ink-2">If you lose your phone, one of them lets you in. Each works once, and they are only shown now.</p>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg bg-canvas px-4 py-3 font-mono">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={download} className="btn-secondary"><Download size={16} strokeWidth={1.75} /> Download</button>
        <button type="button" onClick={copy} className="btn-secondary"><Copy size={16} strokeWidth={1.75} /> Copy</button>
        <button type="button" onClick={onDone} className="btn-primary">I have saved them</button>
      </div>
    </div>
  );
}

// Password, QR code, first code, recovery codes. It is only on once the first code was right.
export function TwoStepSetup({ onDone, onCancel }) {
  const { renewSession } = useAuth();
  const [password, setPassword] = useState('');
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = (work) => async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (err) {
      setError(errorText(err, 'Something went wrong. Try again in a moment.'));
    } finally {
      setBusy(false);
    }
  };
  const start = submit(async () => {
    setSetup((await authAPI.startTwoStep({ password })).data.data);
    setPassword('');
  });
  const confirm = submit(async () => {
    const { data } = await authAPI.confirmTwoStep({ code });
    renewSession(data.token);
    setCodes(data.data.codes);
  });
  const wrong = error && <p role="alert" className="rounded-lg bg-bad-tint px-3 py-2 text-bad">{error}</p>;
  const cancel = onCancel && <button type="button" onClick={onCancel} className="btn-quiet">Cancel</button>;
  if (codes) return <Codes codes={codes} onDone={onDone} />;
  if (!setup) {
    return (
      <form onSubmit={start} className="space-y-4">
        <Field label="Your password" hint="So that only you can change this"><PasswordInput required autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        {wrong}
        <div className="flex gap-2"><button disabled={busy} className="btn-primary">{busy ? 'Checking…' : 'Continue'}</button>{cancel}</div>
      </form>
    );
  }
  return (
    <form onSubmit={confirm} className="space-y-4">
      <div>
        <p className="font-semibold">Scan this with an authenticator app</p>
        <p className="text-ink-2">Google Authenticator, Microsoft Authenticator and 1Password all work.</p>
      </div>
      <QrCode text={setup.address} />
      <p className="text-[13px] text-ink-3">On the phone itself, or the camera does not work? Type this key into the app: <span className="break-all font-mono text-ink">{setup.secret.match(/.{1,4}/g).join(' ')}</span></p>
      <Field label="Code from the app" hint="Six digits, a new one every 30 seconds"><CodeInput autoFocus maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} /></Field>
      {wrong}
      <div className="flex gap-2"><button disabled={busy} className="btn-primary">{busy ? 'Checking…' : 'Turn on'}</button>{cancel}</div>
    </form>
  );
}

const PROOF = [
  { name: 'password', label: 'Your password', wide: true, render: (form, set) => <Field label="Your password"><PasswordInput required autoComplete="current-password" value={form.password} onChange={(e) => set({ password: e.target.value })} /></Field> },
  { name: 'code', label: 'Code', wide: true, render: (form, set) => <Field label="Code from the app, or a recovery code"><CodeInput value={form.code} onChange={(e) => set({ code: e.target.value })} /></Field> },
];

// Under My account.
export default function TwoStep() {
  const { renewSession, updateUser } = useAuth();
  const { data, load } = useRecords(authAPI.twoStep);
  const [open, setOpen] = useState(''); // setup, codes or off
  const [codes, setCodes] = useState(null);
  if (!data) return null;
  const done = () => {
    setOpen('');
    setCodes(null);
    load();
  };
  const signOutOthers = async () => {
    try {
      renewSession((await authAPI.signOutOthers()).data.token);
      toast.success('Signed out everywhere else');
    } catch (err) {
      toast.error(errorText(err, 'Could not sign out the others'));
    }
  };
  return (
    <Card title="Two-step sign-in" action={data.on ? <Badge tone="good" dot>On</Badge> : !open && <button type="button" onClick={() => setOpen('setup')} className="btn-quiet btn-sm">Turn on</button>}>
      {codes ? <Codes codes={codes} onDone={done} /> : open === 'setup' ? (
        <TwoStepSetup onCancel={done} onDone={() => { updateUser({ twoStepOn: true }); toast.success('Two-step sign-in is on'); done(); }} />
      ) : data.on ? (
        <>
          <p className="text-ink-2">After your password, the ERP asks for a code from your phone. On since {shortDate(data.since)}.</p>
          <p className={data.codesLeft < 3 ? 'mt-1 text-warn' : 'mt-1 text-[13px] text-ink-3'}>{data.codesLeft ? `${data.codesLeft} recovery ${data.codesLeft === 1 ? 'code' : 'codes'} left` : 'No recovery codes left. Make new ones'}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => setOpen('codes')} className="btn-secondary btn-sm">New recovery codes</button>
            {!data.required && <button type="button" onClick={() => setOpen('off')} className="btn-quiet btn-sm">Turn off</button>}
          </div>
        </>
      ) : <p className="text-ink-2">Adds a code from your phone to your password, so a stolen password opens nothing.</p>}
      {!open && !codes && <button type="button" onClick={signOutOthers} className="link mt-4 block text-[13px]">Sign out on all other devices</button>}
      {open === 'codes' && !codes && <RecordForm title="New recovery codes" description="The old ones stop working" submitLabel="Make new codes" initial={{ password: '', code: '' }} sections={[{ fields: PROOF }]} onClose={() => setOpen('')} onSave={async (form) => setCodes((await authAPI.newCodes(form)).data.data.codes)} />}
      {open === 'off' && (
        <RecordForm
          title="Turn off two-step sign-in"
          description="Your password alone then opens your account"
          submitLabel="Turn off"
          initial={{ password: '', code: '' }}
          sections={[{ fields: PROOF }]}
          onClose={() => setOpen('')}
          onSave={async (form) => {
            renewSession((await authAPI.twoStepOff(form)).data.token);
            updateUser({ twoStepOn: false });
            toast.success('Two-step sign-in is off');
            done();
          }}
        />
      )}
    </Card>
  );
}
