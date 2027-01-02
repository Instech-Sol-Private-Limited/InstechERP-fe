'use client';

import { useAuth } from '../../contexts/AuthContext';
import { useTab } from '../../hooks/useTab';
import { runsProjects } from '../../lib/roles';
import ChangesPanel from '../../components/delivery/ChangesPanel';
import KpisPanel from '../../components/delivery/KpisPanel';
import MilestonesPanel from '../../components/delivery/MilestonesPanel';
import NotesPanel from '../../components/delivery/NotesPanel';
import OverviewPanel from '../../components/delivery/OverviewPanel';
import ProjectsPanel from '../../components/delivery/ProjectsPanel';
import WorkloadPanel from '../../components/delivery/WorkloadPanel';
import SupportPanel from '../../components/support/SupportPanel';

const PANELS = { overview: OverviewPanel, projects: ProjectsPanel, milestones: MilestonesPanel, requests: NotesPanel, changes: ChangesPanel, support: SupportPanel, workload: WorkloadPanel, kpis: KpisPanel };

export default function DeliveryPage() {
  const { user } = useAuth();
  // BD only follows the projects themselves.
  const [tab] = useTab(runsProjects(user) ? Object.keys(PANELS) : ['projects', 'milestones', 'support'], runsProjects(user) ? 'overview' : 'projects');
  const Panel = PANELS[tab];
  return <Panel />;
}
