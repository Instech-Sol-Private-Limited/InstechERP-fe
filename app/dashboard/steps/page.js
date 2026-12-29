'use client';

import MySteps from '../../../components/hr/MySteps';
import { Card, Empty, PageHeader } from '../../../components/ui';

export default function StepsPage() {
  return (
    <>
      <PageHeader title="Joining and leaving" description="Your part when someone joins or leaves the company" />
      <MySteps empty={<Card flush><Empty title="Nothing to do">When someone in your team joins or leaves, your steps show up here.</Empty></Card>} />
    </>
  );
}
