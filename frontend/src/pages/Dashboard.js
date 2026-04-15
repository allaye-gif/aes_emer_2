import { Layout } from "@/components/Layout";
import { OverviewSection } from "@/components/OverviewSection";
import { InteractiveMap } from "@/components/InteractiveMap";
import { WeatherTable } from "@/components/WeatherTable";
import { ComparisonTrends } from "@/components/ComparisonTrends";
import { AlertsSection } from "@/components/AlertsSection";
import { SynopticAnalysis } from "@/components/SynopticAnalysis";

export default function Dashboard() {
  return (
    <Layout>
      <OverviewSection />
      <InteractiveMap />
      <WeatherTable />
      <ComparisonTrends />
      <AlertsSection />
      <SynopticAnalysis />
    </Layout>
  );
}
