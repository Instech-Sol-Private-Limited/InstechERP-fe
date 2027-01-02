'use client';

import { useTab } from '../../hooks/useTab';
import BuyingPanel from '../../components/operations/BuyingPanel';
import EquipmentPanel from '../../components/operations/EquipmentPanel';
import OverviewPanel from '../../components/operations/OverviewPanel';
import SubscriptionsPanel from '../../components/operations/SubscriptionsPanel';
import DeskPanel from '../../components/requests/DeskPanel';

const PANELS = { overview: OverviewPanel, help: () => <DeskPanel desk="operations" />, buying: BuyingPanel, equipment: EquipmentPanel, subscriptions: SubscriptionsPanel };

export default function OperationsPage() {
  const [tab] = useTab(Object.keys(PANELS), 'overview');
  const Panel = PANELS[tab];
  return <Panel />;
}
