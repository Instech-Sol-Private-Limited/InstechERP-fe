// Names for the HR department's lists. The backend keeps the same keys.
export const STAGES = [['applied', 'Applied'], ['screening', 'Screening'], ['interview', 'Interview'], ['assessment', 'Assessment'], ['offer', 'Offer']];
export const SOURCES = [['referral', 'Referral'], ['linkedin', 'LinkedIn'], ['rozee', 'Rozee.pk'], ['indeed', 'Indeed'], ['website', 'Our website'], ['agency', 'Agency'], ['university', 'University'], ['walk_in', 'Walk-in'], ['other', 'Other']];
export const EMPLOYMENT_TYPES = [['full_time', 'Full time'], ['part_time', 'Part time'], ['contract', 'Contract'], ['internship', 'Internship']];
export const HIRE_REASONS = [['new_role', 'New role'], ['replacement', 'Replaces someone who left'], ['project', 'Needed for a project']];
export const RECOMMENDATIONS = [['strong_yes', 'Strong yes'], ['yes', 'Yes'], ['no', 'No'], ['strong_no', 'Strong no']];
// Written out so that everyone means the same thing by a number.
export const SCORES = [[1, '1, cannot do it'], [2, '2, needs a lot of help'], [3, '3, does it well'], [4, '4, could teach others']];
export const ASSIGNEES = [['hr', 'HR'], ['manager', 'Manager'], ['accounts', 'Accounts'], ['operations', 'Operations'], ['employee', 'The person']];
export const EXIT_REASONS = [['resigned', 'Resigned'], ['terminated', 'Terminated'], ['contract_ended', 'Contract ended'], ['redundant', 'Position closed'], ['retired', 'Retired'], ['other', 'Other']];
export const POLICY_CATEGORIES = [['conduct', 'Conduct'], ['leave', 'Leave'], ['work', 'Working time and place'], ['security', 'Security'], ['pay', 'Pay and benefits'], ['hiring', 'Hiring'], ['performance', 'Performance'], ['exit', 'Leaving'], ['safety', 'Health and safety'], ['other', 'Other']];

export const nameIn = (list, key) => list.find(([value]) => value === key)?.[1] || key || '—';
