'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowRight, Megaphone, Vote } from 'lucide-react';
import { newsAPI, surveysAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { errorText, shortDate } from '../../lib/people';
import PolicyText from '../hr/PolicyText';

const SHOWN = 2;
const LONG = 420; // letters that still fit on a home page

function Item({ news: n, onRead }) {
  const [busy, setBusy] = useState(false);
  const long = n.body.length > LONG;
  const read = async () => {
    setBusy(true);
    try {
      await newsAPI.read(n._id, n.mustConfirm);
      onRead();
    } catch (err) {
      toast.error(errorText(err, 'Could not save. Please try again.'));
      setBusy(false);
    }
  };
  return (
    <li className="px-5 py-4">
      <h3 className="break-words text-[16px] font-semibold leading-6">{n.title}</h3>
      <p className="mb-2 text-[13px] text-ink-3">{n.by?.name || 'The company'}, {shortDate(n.publishedAt)}</p>
      {long ? <p className="line-clamp-3 max-w-2xl break-words leading-6 text-ink-2">{n.body}</p> : <PolicyText text={n.body} />}
      <div className="mt-3">
        {long ? <Link href={`/news?open=${n._id}`} className="btn-secondary btn-sm">{n.mustConfirm ? 'Read and confirm' : 'Read all'}</Link> : <button type="button" disabled={busy} onClick={read} className={`${n.mustConfirm ? 'btn-primary' : 'btn-secondary'} btn-sm`}>{n.mustConfirm ? 'I have read this' : 'Got it'}</button>}
      </div>
    </li>
  );
}

function OpenSurveys() {
  const { data } = useRecords(surveysAPI.mine);
  return (data || []).filter((s) => !s.answered).map((s) => (
    <section key={s._id} aria-label="Open survey" className="card relative flex items-center gap-4 px-5 py-4 transition-colors hover:bg-canvas">
      <Vote size={20} strokeWidth={1.75} className="shrink-0 text-brand" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <Link href="/portal?tab=surveys" className="stretch break-words font-medium">{s.title}</Link>
        <p className="text-[13px] text-ink-3">Anonymous survey, open until {shortDate(s.closesOn)}</p>
      </div>
      <span className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-brand" aria-hidden="true">Answer <ArrowRight size={14} strokeWidth={1.75} /></span>
    </section>
  ));
}

// On top of every home page: news this person has not read yet, and surveys they have not answered. Nothing when there is none.
export default function HomeNews() {
  const { user } = useAuth();
  const { data, load } = useRecords(newsAPI.home);
  const news = data || [];
  return (
    <div className="mb-6 space-y-3 empty:hidden">
      {news.length > 0 && (
        <section aria-label="Company news" className="card">
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
            <h2 className="flex items-center gap-2 font-medium text-brand"><Megaphone size={17} strokeWidth={1.75} aria-hidden="true" /> Company news</h2>
            <Link href="/news" className="link text-[13px]">{news.length > SHOWN ? `${news.length - SHOWN} more` : 'All news'}</Link>
          </div>
          <ul className="divide-y divide-line">{news.slice(0, SHOWN).map((n) => <Item key={n._id} news={n} onRead={load} />)}</ul>
        </section>
      )}
      {user?.employee && <OpenSurveys />}
    </div>
  );
}
