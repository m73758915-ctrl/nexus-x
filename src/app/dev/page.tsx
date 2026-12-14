import type { Metadata } from "next";
import { SectionHeader } from "@/components/sections/section-header";
import { DevWorkspace } from "@/components/dev/dev-workspace";

export const metadata: Metadata = {
  title: "أدوات المطورين",
  description:
    "مختبر برمجي داخل NEXUS X: شغّل JavaScript في إطار معزول، اكتب HTML/CSS وشاهد النتيجة، واختبر التعبيرات النمطية.",
};

export default function DevPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <SectionHeader section="dev" />
      <DevWorkspace />
    </div>
  );
}
