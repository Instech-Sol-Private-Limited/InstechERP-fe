// Names for client support. The backend keeps the same keys.
export const SOURCES = [['email', 'Email'], ['upwork', 'Upwork'], ['fiverr', 'Fiverr'], ['whatsapp', 'WhatsApp'], ['call', 'Call'], ['other', 'Something else']];
export const KINDS = [['bug', 'Something does not work'], ['question', 'Question'], ['change', 'Small change']];
export const KIND_NAMES = { bug: 'Bug', question: 'Question', change: 'Small change' };
export const PRIORITIES = [['urgent', 'Urgent'], ['high', 'High'], ['normal', 'Normal'], ['low', 'Low']];
export const PRIORITY_CHOICES = [['urgent', 'Urgent: the client cannot work'], ['high', 'High: something important is broken'], ['normal', 'Normal'], ['low', 'Low: it can wait']];
export const PRIORITY_TONES = { urgent: 'bad', high: 'warn', normal: 'plain', low: 'plain' };
export const STATES = { new: ['New', 'info'], in_progress: ['In progress', 'info'], waiting: ['Waiting for the client', 'warn'], solved: ['Solved', 'good'], closed: ['Closed', 'plain'] };
export const NOTE_TITLES = { answer: 'Told the client', solved: 'Solved it', reopened: 'Opened it again' };
export const NOT_COVERED = {
  none: 'There is no support plan for this project, so this is extra work.',
  ended: 'The support plan does not run now, so this is extra work.',
  change: 'Free support covers bugs and questions. A change is extra work.',
  hours: 'The support hours of this month are used up, so this is extra work.',
};
export const isOpen = (t) => ['new', 'in_progress', 'waiting'].includes(t.status);

// "today, 15:00"
export const dueText = (due) => {
  const at = new Date(due);
  const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  const day = { '-1': 'yesterday', 0: 'today', 1: 'tomorrow' }[days] || at.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day}, ${at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

const ENDING = 30;
// How a support plan is doing: [key, label, tone].
export function planState(plan, today) {
  if (!plan) return ['none', 'No plan', 'plain'];
  if (plan.until < today) return ['ended', 'Ended', 'bad'];
  if (plan.from > today) return ['running', 'Starts soon', 'info'];
  const days = Math.round((new Date(plan.until) - new Date(today)) / 86400000);
  if (days <= ENDING) return ['ending', days ? `Ends in ${days} ${days === 1 ? 'day' : 'days'}` : 'Ends today', 'warn'];
  return ['running', 'Running', 'good'];
}
