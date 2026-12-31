'use client';

import { bdAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { plural } from '../../lib/people';
import AttentionList from '../AttentionList';
import { Card } from '../ui';

// What a BD has to do today, on their own home page. The BD page has the rest.
export default function BdToday() {
  const { data } = useRecords(bdAPI.today);
  if (!data) return null;
  const card = {
    title: 'Your BD day',
    description: `${plural(data.stats.sentToday, 'proposal')} logged today, ${data.stats.sentMonth} this month`,
  };
  if (data.items.length) return <AttentionList items={data.items} {...card} />;
  return <Card {...card}><p className="text-ink-2">Nothing to follow up or ask for today.</p></Card>;
}
