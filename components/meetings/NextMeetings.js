'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { meetingsAPI } from '../../lib/api';
import { dayIn } from '../../lib/meetings';
import { formatDay } from '../../lib/people';
import { Card } from '../ui';
import { MeetingRow } from './Agenda';

// The next meetings on the founder's home page. Stays away when there are none.
export default function NextMeetings() {
  const router = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => {
    meetingsAPI.list().then((res) => setData(res.data.data)).catch(() => {});
  }, []);
  const next = (data?.meetings || []).filter((m) => ['asked', 'booked'].includes(m.status) && new Date(m.end) > new Date(data.now)).slice(0, 4);
  if (!next.length) return null;
  return (
    <Card title="Your next meetings" action={<Link href="/meetings" className="link">All meetings</Link>} flush>
      <ul className="divide-y divide-line">
        {next.map((m, i) => {
          const day = dayIn(m.start, data.zone);
          return <li key={m._id}>{(!i || dayIn(next[i - 1].start, data.zone) !== day) && <p className="px-5 pt-3 text-[13px] font-medium text-ink-3">{day === dayIn(data.now, data.zone) ? 'Today' : formatDay(day)}</p>}<MeetingRow meeting={m} zone={data.zone} founder={data.founder} now={data.now} onOpen={() => router.push(`/meetings?open=${m._id}`)} /></li>;
        })}
      </ul>
    </Card>
  );
}
