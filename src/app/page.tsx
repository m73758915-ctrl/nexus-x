import { Hero } from "@/components/home/hero";
import { QuickAccess } from "@/components/home/quick-access";
import { Pillars } from "@/components/home/pillars";
import { Traits } from "@/components/home/traits";
import { SectionsGrid } from "@/components/home/sections-grid";
import { StatsStrip } from "@/components/home/stats-strip";
import { StatusCard } from "@/components/home/status-card";
import { CtaBand } from "@/components/home/cta-band";

export default function HomePage() {
  return (
    <div className="pb-4">
      <Hero />
      <QuickAccess />
      <Pillars />
      <Traits />
      <SectionsGrid />
      <StatsStrip />
      <StatusCard />
      <CtaBand />
    </div>
  );
}
