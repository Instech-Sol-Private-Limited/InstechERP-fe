'use client';

import { useAuth } from '../../contexts/AuthContext';
import { useTab } from '../../hooks/useTab';
import { opensArea } from '../../lib/designations';
import BoardPanel from '../../components/board/BoardPanel';
import BugsPanel from '../../components/development/BugsPanel';
import KpisPanel from '../../components/development/KpisPanel';
import NotesPanel from '../../components/development/NotesPanel';
import ReleasesPanel from '../../components/development/ReleasesPanel';
import ReviewsPanel from '../../components/development/ReviewsPanel';
import SkillsPanel from '../../components/development/SkillsPanel';
import TestingPanel from '../../components/development/TestingPanel';
import TodayPanel from '../../components/development/TodayPanel';
import SupportPanel from '../../components/support/SupportPanel';

const PANELS = { today: TodayPanel, board: BoardPanel, reviews: ReviewsPanel, bugs: BugsPanel, support: SupportPanel, testing: TestingPanel, releases: ReleasesPanel, notes: NotesPanel, skills: SkillsPanel, kpis: KpisPanel };

export default function DevelopmentPage() {
  const { user } = useAuth();
  const [tab] = useTab(Object.keys(PANELS).filter((area) => opensArea(user, area) && (area !== 'support' || user?.role === 'developer')), 'today');
  const Panel = PANELS[tab];
  return <Panel />;
}
