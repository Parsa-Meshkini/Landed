import { ClosingCta } from '@/components/marketing/ClosingCta'
import { ComparisonTable } from '@/components/marketing/ComparisonTable'
import { Hero } from '@/components/marketing/Hero'
import { HowItWorks } from '@/components/marketing/HowItWorks'
import { MarketingLayout } from '@/components/marketing/MarketingLayout'
import { ProblemStats } from '@/components/marketing/ProblemStats'
import { ToolsOverview } from '@/components/marketing/ToolsOverview'

export function LandingPage() {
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
