'use client';

import { useTab } from '../../hooks/useTab';
import BalancePanel from '../../components/accounts/BalancePanel';
import BankPanel from '../../components/accounts/BankPanel';
import BillsPanel from '../../components/accounts/BillsPanel';
import ClosePanel from '../../components/accounts/ClosePanel';
import InvoicesPanel from '../../components/accounts/InvoicesPanel';
import KpisPanel from '../../components/accounts/KpisPanel';
import LoansPanel from '../../components/accounts/LoansPanel';
import OverviewPanel from '../../components/accounts/OverviewPanel';
import SettingsPanel from '../../components/accounts/SettingsPanel';
import SettlementsPanel from '../../components/accounts/SettlementsPanel';
import TaxesPanel from '../../components/accounts/TaxesPanel';
import ConnectsPanel from '../../components/bd/ConnectsPanel';
import IncentivesPanel from '../../components/bd/IncentivesPanel';
import PaymentsPanel from '../../components/bd/PaymentsPanel';
import DeskPanel from '../../components/requests/DeskPanel';

const PANELS = {
  overview: OverviewPanel,
  invoices: InvoicesPanel,
  clients: PaymentsPanel,
  connects: ConnectsPanel,
  incentives: IncentivesPanel,
  bills: BillsPanel,
  bank: BankPanel,
  balance: BalancePanel,
  loans: LoansPanel,
  settlements: SettlementsPanel,
  taxes: TaxesPanel,
  close: ClosePanel,
  kpis: KpisPanel,
  settings: SettingsPanel,
  asks: () => <DeskPanel desk="accounts" />,
};

export default function AccountsPage() {
  const [tab] = useTab(Object.keys(PANELS), 'overview');
  const Panel = PANELS[tab];
  return <Panel />;
}
