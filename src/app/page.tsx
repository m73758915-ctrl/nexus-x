import { CommandCenter } from "@/components/home/command-center";
import { QuickAccess } from "@/components/home/quick-access";
import { SectionsGrid } from "@/components/home/sections-grid";
import { Traits } from "@/components/home/traits";

/**
 * The home page is the Command Center: one screen that answers "what do I do
 * now", built from what the person already saved in this browser. Below it,
 * the way into every other part of the site.
 */
export default function HomePage() {
  return (
    <div className="pb-6">
      <CommandCenter />
      <QuickAccess />
      <SectionsGrid />
      <Traits />
    </div>
  );
}
