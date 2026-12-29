// The steps a request can go through, always in this order.
export const STAGES = [
  ['manager', 'Their manager'],
  ['hr', 'HR'],
  ['accounts', 'Accounts'],
  ['operations', 'Operations Manager'],
];
const SHORT = { manager: 'Manager', hr: 'HR', accounts: 'Accounts', operations: 'Operations' };
export const stageLabel = (stage) => SHORT[stage] || 'an answer';

export const EXPENSE_REQUEST_CATEGORIES = ['equipment', 'software', 'office', 'travel', 'internet', 'marketing', 'utilities', 'maintenance', 'rent', 'tax', 'other'];
