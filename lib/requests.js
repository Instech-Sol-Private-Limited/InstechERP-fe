import { formatTime } from './people';

// Names for requests and corrections. The backend keeps the same keys.
export const CORRECTION_REASONS = [
  ['forgot_in', 'Forgot to scan or check in'],
  ['forgot_out', 'Forgot to scan or check out'],
  ['forgot_both', 'Forgot both'],
  ['device', 'The device or portal did not work'],
  ['client_visit', 'Was at a client or on an errand'],
  ['remote', 'Worked from home'],
  ['wrong_status', 'The day is marked wrong'],
  ['other', 'Something else'],
];
export const PAY_TOPICS = [
  ['not_paid', 'I was not paid'],
  ['unpaid_days', 'Days taken off by mistake'],
  ['overtime', 'Overtime is missing or wrong'],
  ['allowance', 'Allowance or bonus is missing or wrong'],
  ['tax', 'Income tax or EOBI'],
  ['loan', 'Advance or loan'],
  ['other', 'Something else'],
];
export const DESK_NAMES = { hr: 'HR', accounts: 'Accounts', operations: 'Operations' };
// What a department can ask for.
export const STAFF_TOPICS = [['document', 'A document'], ['information', 'Information'], ['confirm', 'A confirmation'], ['other', 'Something else']];
// The documents HR can ask for (the backend has them in utils/documents/files.js).
export const WANTED = [['cnic', 'CNIC copy'], ['photo', 'Photo'], ['education', 'Education certificates'], ['cv', 'CV'], ['experience', 'Letters from earlier employers'], ['bank', 'Proof of bank account'], ['tax', 'Tax papers'], ['medical', 'Medical papers'], ['other', 'Something else']];
// What an employee can ask for.
export const EMPLOYEE_TOPICS = {
  hr: [['employment_letter', 'Employment letter'], ['experience_letter', 'Experience letter'], ['change_details', 'Change my details'], ['policy', 'Question about a policy'], ['other', 'Something else']],
  operations: [['computer', 'Computer or phone'], ['internet', 'Internet or email'], ['access', 'Access to a tool or account'], ['office', 'Office, air conditioning or power'], ['supplies', 'Supplies'], ['other', 'Something else']],
  accounts: [['salary_certificate', 'Salary certificate'], ['tax_certificate', 'Tax certificate'], ['bank_details', 'Change my bank account'], ['advance', 'Salary advance'], ['other', 'Something else']],
};

const named = (list, key) => list.find(([id]) => id === key)?.[1] || key;
export const correctionReason = (key) => named(CORRECTION_REASONS, key);
export const payTopic = (key) => named(PAY_TOPICS, key);

export const hours = (checkIn, checkOut) => (checkIn || checkOut ? `${checkIn ? formatTime(checkIn) : 'no check-in'} to ${checkOut ? formatTime(checkOut) : 'no check-out'}` : 'no times');
// HH:MM, as a time field wants it.
export const clock = (value) => (value ? new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
