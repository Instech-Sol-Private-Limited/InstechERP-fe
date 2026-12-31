import { localToday } from './people';

export const PLATFORMS = [['upwork', 'Upwork'], ['fiverr', 'Fiverr'], ['direct', 'Direct client'], ['other', 'Other']];
export const PROJECT_STATUSES = [['active', 'Active'], ['paused', 'Paused'], ['completed', 'Completed'], ['cancelled', 'Cancelled']];
export const PRIORITIES = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['urgent', 'Urgent']];
export const PROJECT_TYPES = [['hourly', 'Hourly'], ['fixed', 'Fixed price']];
export const STAGES = [['discovery', 'Discovery'], ['planning', 'Planning'], ['development', 'Development'], ['qa', 'QA'], ['review', 'Review'], ['delivered', 'Delivered'], ['support', 'Support']];
export const HEALTH = [['on_track', 'On track'], ['needs_attention', 'Needs attention'], ['at_risk', 'At risk'], ['blocked', 'Blocked']];
export const CURRENCIES = [['USD', 'USD, US dollar'], ['PKR', 'PKR, Pakistani rupee']];
export const labelOf = (list, value) => list.find(([id]) => id === value)?.[1] || value || '—';

// A project is late from the day after its deadline, until it is delivered. Lists of the delivery pages bring `late` themselves.
export const isOverdue = (p) => p.late ?? (p.status === 'active' && !['delivered', 'support'].includes(p.deliveryStage) && !!p.deadline && p.deadline.slice(0, 10) < localToday());
export const needsHelp = (p) => p.status === 'active' && ['blocked', 'at_risk', 'needs_attention'].includes(p.healthStatus);
// How a project is doing. Past its deadline it is never "On track".
export const healthOf = (p) => {
  if (p.status !== 'active') return p.status;
  const health = p.healthStatus || 'on_track';
  return health === 'on_track' && isOverdue(p) ? 'late' : health;
};
// The same for a field where somebody chooses it.
export const healthOptions = (late) => (late ? HEALTH.map(([id, text]) => [id, id === 'on_track' ? 'Late' : text]) : HEALTH);
