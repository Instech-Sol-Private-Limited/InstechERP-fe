'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { authAPI } from '../lib/api';
import { useRecords } from '../hooks/useRecords';
import { errorText } from '../lib/people';
import { Card } from './ui';

const CHOICES = [['nobody', 'Everybody decides for themselves'], ['staff', 'Managers and office logins'], ['everybody', 'Everybody, also employees']];

// Who has to use two-step sign-in, under Settings.
export default function SecurityCard() {
  const { data, load } = useRecords(authAPI.twoStep);
  const [saving, setSaving] = useState(false);
  if (!data) return null;
  const choose = async (twoStepFor) => {
    setSaving(true);
    try {
      await authAPI.saveTwoStepRule({ twoStepFor });
      toast.success('Saved');
    } catch (err) {
      toast.error(errorText(err, 'Could not save this'));
    } finally {
      setSaving(false);
      load();
    }
  };
  return (
    <Card title="Two-step sign-in" description="Who has to use a code from their phone besides the password">
      <fieldset disabled={saving || !data.on} className="space-y-2.5">
        <legend className="sr-only">Who has to use it</legend>
        {CHOICES.map(([id, label]) => <label key={id} className={`flex items-center gap-2.5 ${data.on ? '' : 'text-ink-3'}`}><input type="radio" name="twoStepFor" checked={data.rule === id} onChange={() => choose(id)} /> {label}</label>)}
      </fieldset>
      <p className="mt-4 text-[13px] text-ink-3">{data.on ? 'Whoever has not set it up yet does so the next time they open the ERP.' : <><Link href="/portal?tab=account" className="link">Turn it on for yourself</Link> first, then you can ask it of others.</>}</p>
    </Card>
  );
}
