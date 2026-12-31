'use client';

import { useEffect, useRef } from 'react';
import { Empty, LoadError, PageLoading } from '../../components/ui';
import { useRecords } from '../../hooks/useRecords';
import { useTab } from '../../hooks/useTab';
import { avatarsAPI } from '../../lib/api';
import Confirm from '../../components/avatars/Confirm';
import MyAvatar from '../../components/avatars/MyAvatar';
import Ranks from '../../components/avatars/Ranks';
import Rules from '../../components/avatars/Rules';
import Team from '../../components/avatars/Team';

const PANELS = { me: MyAvatar, confirm: Confirm, team: Team, ranks: Ranks, rules: Rules };

export default function AvatarsPage() {
  const { data, failed, load } = useRecords(avatarsAPI.on);
  // Management finds the switch here, also while they have no avatar themselves.
  const open = data ? Object.keys(PANELS).filter((id) => id === 'confirm' || data.on || (data.manages && id !== 'me')) : [];
  const [tab] = useTab(open, data?.on ? 'me' : data?.manages ? 'rules' : 'confirm');
  // Somebody without an avatar, who came to confirm: the page stays after the last answer.
  const confirming = useRef(false);
  if (data?.waiting) confirming.current = true;
  useEffect(() => {
    window.addEventListener('avatars-changed', load);
    return () => window.removeEventListener('avatars-changed', load);
  }, [load]);
  if (failed && !data) return <LoadError onRetry={load} />;
  if (!data) return <PageLoading />;
  if (!data.on && !data.manages && !confirming.current) return <div className="card"><Empty title="The avatars are not switched on for you">The Super Admin or the Operations Manager decides who takes part.</Empty></div>;
  const Panel = PANELS[tab];
  return <Panel />;
}
