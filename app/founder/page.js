'use client';

import { useAuth } from '../../contexts/AuthContext';
import { useTab } from '../../hooks/useTab';
import { hasFullAccess } from '../../lib/roles';
import CompanyAnalysis from '../../components/ai/CompanyAnalysis';
import CashPanel from '../../components/founder/CashPanel';
import ClientsPanel from '../../components/founder/ClientsPanel';
import DecisionsPanel from '../../components/founder/DecisionsPanel';
import GoalsPanel from '../../components/founder/GoalsPanel';
import HealthPanel from '../../components/founder/HealthPanel';

const PANELS = {
  health: HealthPanel,
  analysis: CompanyAnalysis,
  cash: CashPanel,
  clients: ClientsPanel,
  goals: GoalsPanel,
  decisions: DecisionsPanel,
};

// Managers only have the goals they lead.
export default function FounderPage() {
  const { user } = useAuth();
  const all = hasFullAccess(user);
  const [tab] = useTab(all ? Object.keys(PANELS) : ['goals'], all ? 'health' : 'goals');
  const Panel = PANELS[tab];
  return <Panel />;
}
