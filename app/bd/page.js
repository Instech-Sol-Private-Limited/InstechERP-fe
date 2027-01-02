'use client';

import { useAuth } from '../../contexts/AuthContext';
import { useTab } from '../../hooks/useTab';
import { inBdTeam, runsBd } from '../../lib/roles';
import NotesPanel from '../../components/delivery/NotesPanel';
import ConnectsPanel from '../../components/bd/ConnectsPanel';
import FiverrPanel from '../../components/bd/FiverrPanel';
import HandoversPanel from '../../components/bd/HandoversPanel';
import IncentivesPanel from '../../components/bd/IncentivesPanel';
import LeadsPanel from '../../components/bd/LeadsPanel';
import LogPanel from '../../components/bd/LogPanel';
import MoneyPanel from '../../components/bd/MoneyPanel';
import MonthPanel from '../../components/bd/MonthPanel';
import OutreachPanel from '../../components/bd/OutreachPanel';
import SettingsPanel from '../../components/bd/SettingsPanel';
import TodayPanel from '../../components/bd/TodayPanel';

const EVERYONE = { today: TodayPanel, leads: LeadsPanel, handovers: HandoversPanel, requests: NotesPanel };
const TEAMS = { upwork: { log: LogPanel, connects: ConnectsPanel }, fiverr: { fiverr: FiverrPanel }, outreach: { outreach: OutreachPanel } };
const MANAGERS = { month: MonthPanel, money: MoneyPanel, settings: SettingsPanel };

export default function BdPage() {
  const { user } = useAuth();
  const panels = { ...EVERYONE, ...Object.assign({}, ...Object.entries(TEAMS).filter(([team]) => inBdTeam(user, team)).map(([, own]) => own)), ...(user?.role !== 'admin' && { incentives: IncentivesPanel }), ...(runsBd(user) && MANAGERS) };
  const [tab] = useTab(Object.keys(panels), 'today');
  const Panel = panels[tab];
  return <Panel />;
}
