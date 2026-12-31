// Names for the Business Development lists. The backend keeps the same keys.
export const LEAD_STATUSES = [['new', 'New'], ['engaging', 'Engaging'], ['meeting', 'Meeting booked'], ['ghosting', 'Ghosting'], ['won', 'Won'], ['dead', 'Dead']];
export const LEAD_TONES = { new: 'info', engaging: 'info', meeting: 'good', ghosting: 'warn', won: 'good', dead: 'plain' };
export const OPEN_STATUSES = LEAD_STATUSES.slice(0, 4);
export const isOpen = (lead) => OPEN_STATUSES.some(([id]) => id === lead.status);
export const SOURCES = [['invite', 'Invite'], ['direct', 'Direct message'], ['returning', 'Returning client'], ['referral', 'Referral']];
export const ALL_SOURCES = [['proposal', 'Proposal'], ...SOURCES];
export const LOST = [['hired_other', 'Hired somebody else'], ['budget', 'Budget too low'], ['no_answer', 'Stopped answering'], ['not_real', 'Not a real client'], ['not_a_fit', 'Not a fit for us'], ['job_cancelled', 'Job was cancelled'], ['other', 'Something else']];
export const PLACES = [['', 'Not noted'], ['1-5', '1 to 5'], ['5-10', '5 to 10'], ['10-15', '10 to 15'], ['15-20', '15 to 20'], ['20-50', '20 to 50'], ['50+', 'More than 50']];
export const STRATEGIES = [['quality', 'Quality'], ['quick', 'Quick'], ['', 'Not noted']];
export const EXTRAS = [['portfolio', 'Portfolio'], ['prototype', 'Prototype'], ['video', 'Video'], ['audit', 'Audit']];
export const CLOSED = [['', 'Still open'], ['job_cancelled', 'Job was cancelled'], ['hired_other', 'Hired somebody else'], ['no_answer', 'No answer'], ['withdrawn', 'We withdrew it']];
export const PAYMENT_STATES = { planned: ['Work not finished', 'plain'], ready: ['Ask the client now', 'warn'], requested: ['Asked', 'info'], clearing: ['Accounts confirms', 'info'], paid: ['Paid', 'good'] };
export const MILESTONE_STATES = { done: ['Completed', 'good'], done_late: ['Completed late', 'warn'], blocked: ['Blocked', 'bad'], late: ['Late', 'bad'], in_progress: ['In progress', 'info'], not_started: ['Not started', 'plain'] };
export const MONEY_UNITS = [['USD', 'USD'], ['PKR', 'PKR']];

// A choice of names that people add to in BD settings. Keeps a name that was removed later.
export const namesFor = (list, current, empty = 'Choose') => [['', empty], ...[...new Set([...list, current].filter(Boolean))].map((n) => [n, n])];

export const inDays = (key, by) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
};
