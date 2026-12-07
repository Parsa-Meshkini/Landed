import { usePageMeta } from '@/hooks/usePageMeta'
import { ClosingCta } from '@/components/marketing/ClosingCta'
import { ComparisonTable } from '@/components/marketing/ComparisonTable'
import { Hero } from '@/components/marketing/Hero'
import { HowItWorks } from '@/components/marketing/HowItWorks'
import { MarketingLayout } from '@/components/marketing/MarketingLayout'
import { ProblemStats } from '@/components/marketing/ProblemStats'
import { ToolsOverview } from '@/components/marketing/ToolsOverview'

export function LandingPage() {
  usePageMeta({
    title: 'Landed: money and credit for newcomers to Canada',
    description:
      'Land, then build credit. A free 90-day checklist, credit-building tools and a budget planner made for newcomers to Canada.',
    path: '/',
  })
  return (
    <MarketingLayout>
      <Hero />
      <ToolsOverview />
      <HowItWorks />
      <ComparisonTable />
      <ProblemStats />
      <ClosingCta />
    </MarketingLayout>
  )
}
