'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { companyEmailAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { errorText, localToday, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import PasswordInput from '../PasswordInput';
import { Field } from '../RecordForm';
import { Badge, Card, LoadError, Loading } from '../ui';

const SLACK_DAYS = 30; // how long Slack keeps a new invite link working
const inDays = (n) => { const d = new Date(`${localToday()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

function Hostinger({ setup, busy, run }) {
  const confirm = useConfirm();
  const [key, setKey] = useState('');
  const [domains, setDomains] = useState(null);
  const [domain, setDomain] = useState('');
  const [saving, setSaving] = useState(false);
  const [seats, setSeats] = useState(null);
  useEffect(() => {
    setSeats(null);
    if (setup.domain) companyEmailAPI.seats().then((res) => setSeats(res.data.data)).catch((err) => setSeats({ problem: errorText(err, 'Hostinger did not answer.') }));
  }, [setup.domain]);
  const connect = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { choose } = (await companyEmailAPI.connect({ key, domain })).data.data;
      if (choose) {
        setDomains(choose);
        setDomain(choose[0]);
      } else {
        setKey('');
        setDomains(null);
        await run(async () => {}, 'Hostinger connected');
      }
    } catch (err) {
      toast.error(errorText(err, 'Could not connect'));
    }
    setSaving(false);
  };
  const disconnect = async () => {
    if (await confirm({ title: 'Disconnect Hostinger?', body: 'HR can no longer create company emails. Mailboxes that exist keep working.', action: 'Disconnect' })) run(() => companyEmailAPI.disconnect(), 'Disconnected');
  };
  return (
    <Card title="Company email at Hostinger" description="Where new mailboxes are made" action={setup.domain && setup.canConnect && <button type="button" disabled={busy} onClick={disconnect} className="btn-quiet btn-sm">Disconnect</button>}>
      {setup.domain ? (
        <div>
          <p className="flex flex-wrap items-center gap-2"><span className="font-medium">@{setup.domain}</span><Badge tone={seats?.problem ? 'warn' : 'good'} dot>{seats?.problem ? 'Needs attention' : 'Connected'}</Badge></p>
          {seats && <p className="mt-1 text-ink-3">{seats.problem || (seats.seats ? `${seats.used} of ${seats.seats} mailboxes used` : `${seats.used} mailboxes`)}</p>}
        </div>
      ) : !setup.canConnect ? <p className="text-ink-2">Not connected yet. The Super Admin or the Operations Manager can connect it here.</p> : (
        <form onSubmit={connect} className="space-y-4">
          <p className="text-ink-2">In Hostinger, open <a href="https://hpanel.hostinger.com/profile/api" target="_blank" rel="noreferrer" className="link">your account&apos;s API page</a>, make a new key and paste it here. The key can do everything your Hostinger account can, so do not share it. The ERP stores it encrypted and uses it for mailboxes only.</p>
          <Field label="Hostinger API key"><PasswordInput required maxLength={500} autoComplete="off" value={key} onChange={(e) => { setKey(e.target.value); setDomains(null); setDomain(''); }} /></Field>
          {domains && <Field label="Domain for company emails"><select className="input" value={domain} onChange={(e) => setDomain(e.target.value)}>{domains.map((d) => <option key={d}>{d}</option>)}</select></Field>}
          <button disabled={saving || !key} className="btn-primary">{saving ? 'Connecting…' : domains ? 'Use this domain' : 'Connect Hostinger'}</button>
        </form>
      )}
    </Card>
  );
}

function Slack({ setup, busy, run }) {
  const [link, setLink] = useState(setup.slackLink);
  const [until, setUntil] = useState(setup.slackLinkUntil);
  const old = setup.slackLinkUntil && setup.slackLinkUntil < localToday();
  // Links made with "Copy invite link" stop after 30 days. A sign-up page for an approved email domain does not.
  const type = (value) => {
    setLink(value);
    if (value.trim() !== setup.slackLink) setUntil(value.includes('/shared_invite/') ? inDays(SLACK_DAYS) : '');
  };
  const save = (e) => {
    e.preventDefault();
    run(() => companyEmailAPI.saveSlack({ link, until }), link.trim() ? 'Slack link saved' : 'Slack link removed');
  };
  return (
    <Card title="Slack invite" description="Emailed to each new company email by itself">
      <form onSubmit={save} className="space-y-4">
        {setup.slackLink && <Badge tone={old ? 'bad' : 'good'} dot>{old ? `Ran out on ${shortDate(setup.slackLinkUntil)}` : setup.slackLinkUntil ? `Works until ${shortDate(setup.slackLinkUntil)}` : 'In use'}</Badge>}
        <p className="text-ink-2">In Slack, choose Invite people, then Copy invite link, and paste it here. Slack stops these links after 30 days or 400 people, and HR is reminded five days before the date below.</p>
        <Field label="Invite link"><input type="url" className="input" maxLength={500} placeholder="https://join.slack.com/t/…" value={link} onChange={(e) => type(e.target.value)} /></Field>
        {link && <Field label="Last day it works" optional hint="Leave empty when it does not run out"><input type="date" className="input" value={until} onChange={(e) => setUntil(e.target.value)} /></Field>}
        <button disabled={busy || (link === setup.slackLink && until === setup.slackLinkUntil)} className="btn-primary">{busy ? 'Saving…' : 'Save link'}</button>
      </form>
    </Card>
  );
}

// Where new mailboxes come from, and the Slack link that is emailed to them.
export default function WelcomePanel() {
  const { data, failed, busy, load, run } = useRecords(() => companyEmailAPI.get());
  if (failed) return <LoadError what="email and Slack" onRetry={load} />;
  if (!data) return <Card flush><Loading /></Card>;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Hostinger setup={data} busy={busy} run={run} />
      <Slack key={`${data.slackLink} ${data.slackLinkUntil}`} setup={data} busy={busy} run={run} />
    </div>
  );
}
