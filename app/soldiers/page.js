'use client';

import { useEffect, useRef } from 'react';
import { Empty, LoadError, PageLoading } from '../../components/ui';
import { useRecords } from '../../hooks/useRecords';
import { useTab } from '../../hooks/useTab';
import { soldiersAPI } from '../../lib/api';
import Confirm from '../../components/soldiers/Confirm';
import MySoldier from '../../components/soldiers/MySoldier';
import Ranks from '../../components/soldiers/Ranks';
import Rules from '../../components/soldiers/Rules';
import Team from '../../components/soldiers/Team';

const PANELS = { me: MySoldier, confirm: Confirm, team: Team, ranks: Ranks, rules: Rules };

export default function SoldiersPage() {
  const { data, failed, load } = useRecords(soldiersAPI.on);
  // Management finds the switch here, also while they have no soldier themselves.
  const open = data ? Object.keys(PANELS).filter((id) => id === 'confirm' || data.on || (data.manages && id !== 'me')) : [];
  const [tab] = useTab(open, data?.on ? 'me' : data?.manages ? 'rules' : 'confirm');
  // Somebody without a soldier, who came to confirm: the page stays after the last answer.
  const confirming = useRef(false);
  if (data?.waiting) confirming.current = true;
  useEffect(() => {
    window.addEventListener('soldiers-changed', load);
    return () => window.removeEventListener('soldiers-changed', load);
  }, [load]);
  if (failed && !data) return <LoadError onRetry={load} />;
  if (!data) return <PageLoading />;
  if (!data.on && !data.manages && !confirming.current) return <div className="card"><Empty title="The soldiers are not switched on for you">The Super Admin or the Operations Manager decides who takes part.</Empty></div>;
  const Panel = PANELS[tab];
  return <Panel />;
}
