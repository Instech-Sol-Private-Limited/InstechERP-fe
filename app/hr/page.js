'use client';

import { useAuth } from '../../contexts/AuthContext';
import { useTab } from '../../hooks/useTab';
import { canSeeSalaries } from '../../lib/roles';
import ExpensesPanel from '../../components/ExpensesPanel';
import AttendancePanel from '../../components/hr/AttendancePanel';
import DevicesPanel from '../../components/hr/DevicesPanel';
import EmployeesPanel from '../../components/hr/EmployeesPanel';
import LeavesPanel from '../../components/hr/LeavesPanel';
import OverviewPanel from '../../components/hr/OverviewPanel';
import PayrollPanel from '../../components/hr/PayrollPanel';
import RequestsPanel from '../../components/hr/RequestsPanel';
import ShiftsPanel from '../../components/hr/ShiftsPanel';

const PANELS = {
  dashboard: OverviewPanel,
  employees: EmployeesPanel,
  attendance: AttendancePanel,
  leaves: LeavesPanel,
  shifts: ShiftsPanel,
  devices: DevicesPanel,
  payroll: PayrollPanel,
  expenses: ExpensesPanel,
  requests: RequestsPanel,
};
const TIME = ['attendance', 'leaves', 'shifts', 'devices'];
const SALARY = ['payroll', 'requests'];

export default function HRPage() {
  const { user } = useAuth();
  const allowed = Object.keys(PANELS).filter((id) => (user?.role === 'accountant' ? !TIME.includes(id) : canSeeSalaries(user) || !SALARY.includes(id)));
  const [tab] = useTab(allowed, 'dashboard');
  const Panel = PANELS[tab];
  return <Panel />;
}
