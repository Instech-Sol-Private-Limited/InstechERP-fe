'use client';

import { useEffect, useRef } from 'react';
import { Empty, LoadError, PageLoading } from '../../components/ui';
import { useRecords } from '../../hooks/useRecords';
import { useTab } from '../../hooks/useTab';
import { cardsAPI } from '../../lib/api';
import Confirm from '../../components/cards/Confirm';
import MyCard from '../../components/cards/MyCard';
import Rules from '../../components/cards/Rules';
import Story from '../../components/cards/Story';
import Team from '../../components/cards/Team';

const PANELS = { me: MyCard, story: Story, confirm: Confirm, team: Team, rules: Rules };

export default function CardsPage() {
  const { data, failed, load } = useRecords(cardsAPI.on);
  // Management finds the switch here, also while they have no card themselves.
  const open = data ? Object.keys(PANELS).filter((id) => id === 'confirm' || data.on || (data.manages && !['me', 'story'].includes(id))) : [];
  const [tab] = useTab(open, data?.on ? 'me' : data?.manages ? 'rules' : 'confirm');
  // Somebody without a card, who came to confirm: the page stays after the last answer.
  const confirming = useRef(false);
  if (data?.waiting) confirming.current = true;
  useEffect(() => {
    window.addEventListener('cards-changed', load);
    return () => window.removeEventListener('cards-changed', load);
  }, [load]);
  if (failed && !data) return <LoadError onRetry={load} />;
  if (!data) return <PageLoading />;
  if (!data.on && !data.manages && !confirming.current) return <div className="card"><Empty title="The cards are not switched on for you">The Super Admin or the Operations Manager decides who takes part.</Empty></div>;
  const Panel = PANELS[tab];
  return <Panel />;
}
