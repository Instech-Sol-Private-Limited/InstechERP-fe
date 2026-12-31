import { healthOf } from '../lib/projects';
import { Badge, StatusBadge } from './ui';

// One badge for how a project is doing: its status once it has stopped, "Late" when it is past its deadline, or its health.
export default function HealthBadge({ project }) {
  const health = healthOf(project);
  return health === 'late' ? <Badge tone="bad" dot>Late</Badge> : <StatusBadge status={health} />;
}
