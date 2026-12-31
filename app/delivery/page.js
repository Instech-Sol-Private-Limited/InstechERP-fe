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

const PANELS = { overview: OverviewPanel, projects: ProjectsPanel, milestones: MilestonesPanel, requests: NotesPanel, changes: ChangesPanel, workload: WorkloadPanel, kpis: KpisPanel };

export default function DeliveryPage() {
  const { user } = useAuth();
  // BD only follows the projects themselves.
  const [tab] = useTab(runsProjects(user) ? Object.keys(PANELS) : ['projects', 'milestones'], runsProjects(user) ? 'overview' : 'projects');
  const Panel = PANELS[tab];
  return <Panel />;
}
