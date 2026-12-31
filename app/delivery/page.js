'use client';

import { useTab } from '../../hooks/useTab';
import ChangesPanel from '../../components/delivery/ChangesPanel';
import KpisPanel from '../../components/delivery/KpisPanel';
import MilestonesPanel from '../../components/delivery/MilestonesPanel';
import OverviewPanel from '../../components/delivery/OverviewPanel';
import ProjectsPanel from '../../components/delivery/ProjectsPanel';
import WorkloadPanel from '../../components/delivery/WorkloadPanel';

const PANELS = { overview: OverviewPanel, projects: ProjectsPanel, milestones: MilestonesPanel, changes: ChangesPanel, workload: WorkloadPanel, kpis: KpisPanel };

export default function DeliveryPage() {
  const [tab] = useTab(Object.keys(PANELS), 'overview');
  const Panel = PANELS[tab];
  return <Panel />;
}
