'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { authAPI, settingsAPI } from '../../../lib/api';
import { useAuth } from '../../../contexts/AuthContext';
import { ROLE_LABELS } from '../../../lib/nav';
import { errorText, shortDate } from '../../../lib/people';
import PasswordForm from '../../../components/PasswordForm';
import { Field } from '../../../components/RecordForm';
import { Card, PageHeader } from '../../../components/ui';

function ProfileCard() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      updateUser((await authAPI.updateProfile({ name })).data.user);
      toast.success('Name saved');
    } catch (err) {
      toast.error(errorText(err, 'Could not save your name'));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card title="Profile" description={`${ROLE_LABELS[user?.role]}, since ${shortDate(user?.createdAt)}`}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Full name"><input className="input" required maxLength={60} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Email" hint="The email cannot be changed"><input className="input" type="email" disabled value={user?.email || ''} /></Field>
        <button disabled={saving || name === user?.name} className="btn-primary">{saving ? 'Saving…' : 'Save name'}</button>
      </form>
    </Card>
  );
}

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

export default function SettingsPage() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid max-w-5xl items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <ProfileCard />
          {user?.role === 'superadmin' && <RateCard />}
        </div>
        <PasswordForm />
      </div>
    </>
  );
}
