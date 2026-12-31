// Names for the Project Management department's lists. The backend keeps the same keys.
export const TASK_STATUSES = [['todo', 'To do'], ['in_progress', 'In progress'], ['review', 'To check'], ['done', 'Done']];
export const TASK_KINDS = [['task', 'Task'], ['bug', 'Bug'], ['change', 'Agreed change']];
export const LEVELS = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']];
export const CHANGE_LABELS = { waiting: 'Needs approval', approved: 'Ask the client', rejected: 'Not approved', accepted: 'Client agreed', declined: 'Client said no' };
export const CHANGE_TONES = { waiting: 'warn', approved: 'info', rejected: 'bad', accepted: 'good', declined: 'plain' };

// A calendar day (YYYY-MM-DD), with the year only when it is another one.
export const dayText = (day) => (day ? new Date(`${day.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(day.slice(0, 4) !== String(new Date().getFullYear()) && { year: 'numeric' }), timeZone: 'UTC' }) : '');
export const hoursText = (n) => `${Math.round((Number(n) || 0) * 10) / 10} h`;
export const isLate = (task, today) => !!task.due && task.due < today && !['review', 'done'].includes(task.status);

// Lists are typed one item to a line.
export const toLines = (text) => String(text || '').split('\n').map((l) => l.replace(/^\s*[-•]\s*/, '').trim()).filter(Boolean);
// "Drive folder https://..." on each line.
export const toLinks = (text) => toLines(text).map((line) => {
  const url = line.match(/\S+$/)[0];
  return { url, label: line.slice(0, line.length - url.length).replace(/[:\s-]+$/, '').trim() };
});
export const fromLinks = (links) => (links || []).map((l) => [l.label, l.url].filter(Boolean).join(' ')).join('\n');

export const MILESTONE_STATES = { done: ['Completed', 'good'], done_late: ['Completed late', 'warn'], blocked: ['Blocked', 'bad'], late: ['Late', 'bad'], in_progress: ['In progress', 'info'], not_started: ['Not started', 'plain'] };
// How a milestone is doing, from its dates and its tasks.
export function milestoneState(m, tasks, today) {
  if (m.doneOn) return m.planned && m.doneOn > m.planned ? 'done_late' : 'done';
  if (m.blocker) return 'blocked';
  if (m.due < today) return 'late';
  return (m.startOn && m.startOn <= today) || m.started || tasks.some((t) => t.milestone === m._id && t.status !== 'todo') ? 'in_progress' : 'not_started';
}

export const projectLink = (id, view = 'overview') => `/delivery?tab=projects&open=${id}&view=${view}`;

// Why a date moved. The backend keeps the same keys.
export const REASONS = [['revision', 'The client asked for a revision'], ['client', 'The client answered late'], ['scope', 'More work was agreed'], ['ours', 'We need more time'], ['other', 'Something else'], ['first', 'First date']];
export const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
export const firstDeadline = ({ plan, project }) => {
  const first = (plan.timeline || []).find((t) => t.what === 'deadline');
  return first ? first.from || first.to : project.deadline;
};

export const NOTE_KINDS = [['client', 'Something from the client'], ['blocker', 'Holds the work up'], ['request', 'Request'], ['note', 'For information']];
export const SIDES = { bd: 'BD', bd_manager: 'BD Manager', project_manager: 'the project manager' };
