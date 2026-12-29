import { formatMoney } from './currency';
import { formatMonth } from './people';

// The lines of a payslip, on paper and in the portal.
export const EARNED = [['baseSalary', 'Base salary'], ['allowance', 'Allowance'], ['bonus', 'Bonus'], ['overtime', 'Overtime'], ['arrears', 'Added for earlier months']];
export const TAKEN = [['deductions', 'Unpaid days and other deductions'], ['tax', 'Income tax'], ['eobi', 'EOBI'], ['advance', 'Advance'], ['loanDeduction', 'Loan'], ['recovery', 'Taken back for earlier months']];

// Which months the last lines are about.
export const correctionLines = (p) => (p.corrections || []).map((c) => `Correction for ${formatMonth(c.month)}: ${formatMoney(c.amount, c.currency)} ${c.side === 'add' ? 'added' : 'taken back'}`);
