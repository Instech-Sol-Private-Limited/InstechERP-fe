'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Tabs } from '../ui';
import CompanyLoans from './CompanyLoans';
import StaffLoans from './StaffLoans';

export default function LoansPanel() {
  const router = useRouter();
  const view = useSearchParams().get('view') === 'company' ? 'company' : 'staff';
  return (
    <>
      <Tabs className="mb-5" items={[['staff', 'Staff'], ['company', 'Company loans']]} value={view} onChange={(id) => router.push(`/accounts?tab=loans${id === 'company' ? '&view=company' : ''}`, { scroll: false })} />
      {view === 'company' ? <CompanyLoans /> : <StaffLoans />}
    </>
  );
}
