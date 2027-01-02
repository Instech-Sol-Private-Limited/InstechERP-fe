// The backend decides what a role can really do (utils/roles.js); this only decides what to show.
export const PORTAL_ROLES = ['employee', 'developer', 'bd'];
export const MANAGER_ROLES = ['project_manager', 'bd_manager', 'hr', 'accountant', 'operations_manager'];

export const isPortalUser = (user) => PORTAL_ROLES.includes(user?.role);

// The Operations Manager can do everything the Super Admin can, except change the Super Admin's account.
export const hasFullAccess = (user) => ['superadmin', 'operations_manager'].includes(user?.role);

// The Company pages: everything for full access, the goals they lead for the other managers.
export const leadsGoals = (user) => hasFullAccess(user) || MANAGER_ROLES.includes(user?.role);

// The Accounts department's own pages.
export const runsAccounts = (user) => hasFullAccess(user) || user?.role === 'accountant';

// The Project Management department's own pages. Project managers see the projects they were given.
export const runsProjects = (user) => hasFullAccess(user) || ['admin', 'project_manager'].includes(user?.role);

// The Development department's own pages: developers, and whoever runs their projects.
export const worksInDevelopment = (user) => runsProjects(user) || user?.role === 'developer';

// The Business Development department: BDs see their own work, whoever runs it sees everyone's.
export const runsBd = (user) => hasFullAccess(user) || ['admin', 'bd_manager'].includes(user?.role);
export const worksInBd = (user) => runsBd(user) || user?.role === 'bd';

// The HR department's own pages.
export const runsHr = (user) => hasFullAccess(user) || user?.role === 'hr';

// Regular admins and the other managers never see salaries.
export const canSeeSalaries = (user) => hasFullAccess(user) || ['hr', 'accountant'].includes(user?.role);

// BD's projects: they follow what they won, and make new ones.
export const followsProjects = (user) => runsProjects(user) || worksInBd(user);

// The accountant can view projects but not create or edit them.
export const canManageProjects = (user) => hasFullAccess(user) || user?.role === 'admin';
// Letters, contracts and forms: everybody in the office, and BDs for their clients. Admins and HR upload the letterhead.
// The BD teams somebody works in. Whoever runs the department works in all of them.
export const BD_TEAMS = [['upwork', 'Upwork'], ['fiverr', 'Fiverr'], ['outreach', 'Outreach']];
export const bdTeamsOf = (user) => (user?.role !== 'bd' ? BD_TEAMS.map(([id]) => id) : user.bdTeams?.length ? user.bdTeams : ['upwork']);
export const inBdTeam = (user, team) => worksInBd(user) && bdTeamsOf(user).includes(team);
export const usesDocuments = (user) => !!user && (!isPortalUser(user) || user.role === 'bd');
export const managesPaper = (user) => runsHr(user) || user?.role === 'admin';
// Meetings with the founder: BDs book them for clients, managers to talk something over.
export const usesMeetings = (user) => !!user && (!isPortalUser(user) || user.role === 'bd');
// Import and export of lists. What a role finds there follows from what it may see.
export const movesData = (user) => !!user && (!isPortalUser(user) || user.role === 'bd');
export const makesProjects = (user) => canManageProjects(user) || ['bd', 'bd_manager'].includes(user?.role);
