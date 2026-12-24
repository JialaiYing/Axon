import { AnalyticsOverview } from "@/components/analytics/analytics-overview";
import { AppPage } from "@/components/layout/app-page";
import { RankSection } from "@/components/rank/rank-section";

export default function ProgressPage() {
  return (
    <AppPage title="Progress">
      <div className="space-y-12">
        <RankSection />
        <AnalyticsOverview />
      </div>
    </AppPage>
  );
}
