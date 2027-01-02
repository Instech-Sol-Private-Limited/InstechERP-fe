'use client';

import { useAuth } from '../../contexts/AuthContext';
import { useTab } from '../../hooks/useTab';
import { canSeeSalaries, runsHr } from '../../lib/roles';
import ExpensesPanel from '../../components/ExpensesPanel';
import AttendancePanel from '../../components/hr/AttendancePanel';
import CorrectionsPanel from '../../components/hr/CorrectionsPanel';
import DevicesPanel from '../../components/hr/DevicesPanel';
import EmployeesPanel from '../../components/hr/EmployeesPanel';
import HrKpisPanel from '../../components/hr/HrKpisPanel';
import JourneysPanel from '../../components/hr/JourneysPanel';
import LeavesPanel from '../../components/hr/LeavesPanel';
import OverviewPanel from '../../components/hr/OverviewPanel';
import PayrollPanel from '../../components/hr/PayrollPanel';
import PoliciesPanel from '../../components/hr/PoliciesPanel';
import RecruitmentPanel from '../../components/hr/RecruitmentPanel';
import RequestsPanel from '../../components/hr/RequestsPanel';
import SurveysPanel from '../../components/surveys/SurveysPanel';
import ShiftsPanel from '../../components/hr/ShiftsPanel';
import PapersPanel from '../../components/documents/PapersPanel';
import DeskPanel from '../../components/requests/DeskPanel';

const PANELS = {
  dashboard: OverviewPanel,
  employees: EmployeesPanel,
  documents: PapersPanel,
  attendance: AttendancePanel,
  leaves: LeavesPanel,
  shifts: ShiftsPanel,
  devices: DevicesPanel,
  payroll: PayrollPanel,
  expenses: ExpensesPanel,
  requests: RequestsPanel,
  recruitment: () => <RecruitmentPanel base="/hr?tab=recruitment" />,
  onboarding: () => <JourneysPanel key="onboarding" kind="onboarding" />,
  offboarding: () => <JourneysPanel key="offboarding" kind="offboarding" />,
  policies: PoliciesPanel,
  surveys: SurveysPanel,
  kpis: HrKpisPanel,
  corrections: CorrectionsPanel,
  asks: () => <DeskPanel desk="hr" />,
};
const HR = ['documents', 'recruitment', 'onboarding', 'offboarding', 'policies', 'surveys', 'kpis', 'asks'];
const TIME = ['attendance', 'leaves', 'shifts', 'devices'];
const SALARY = ['payroll', 'requests', 'corrections'];

export default function HRPage() {
  const { user } = useAuth();
  const allowed = Object.keys(PANELS).filter((id) => (HR.includes(id) ? runsHr(user) : user?.role === 'accountant' ? !TIME.includes(id) : canSeeSalaries(user) || !SALARY.includes(id)));
  const [tab] = useTab(allowed, 'dashboard');
  const Panel = PANELS[tab];
  return <Panel />;
}
