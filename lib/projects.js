export const PLATFORMS = [['upwork', 'Upwork'], ['fiverr', 'Fiverr'], ['direct', 'Direct client'], ['other', 'Other']];
export const PROJECT_STATUSES = [['active', 'Active'], ['paused', 'Paused'], ['completed', 'Completed'], ['cancelled', 'Cancelled']];
export const PRIORITIES = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['urgent', 'Urgent']];
export const PROJECT_TYPES = [['hourly', 'Hourly'], ['fixed', 'Fixed price']];
export const STAGES = [['discovery', 'Discovery'], ['planning', 'Planning'], ['development', 'Development'], ['qa', 'QA'], ['review', 'Review'], ['delivered', 'Delivered'], ['support', 'Support']];
export const HEALTH = [['on_track', 'On track'], ['needs_attention', 'Needs attention'], ['at_risk', 'At risk'], ['blocked', 'Blocked']];
export const CURRENCIES = [['USD', 'USD, US dollar'], ['PKR', 'PKR, Pakistani rupee']];
export const labelOf = (list, value) => list.find(([id]) => id === value)?.[1] || value || '—';

export const isOverdue = (p) => p.status === 'active' && !!p.deadline && new Date(p.deadline) < new Date();
export const needsHelp = (p) => p.status === 'active' && ['blocked', 'at_risk', 'needs_attention'].includes(p.healthStatus);
